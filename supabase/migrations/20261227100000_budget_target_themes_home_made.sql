-- ============================================================
-- Budget: a target, envelopes by theme, home-made offers, moments (#172)
--
-- What changes:
--   * budget_targets        what the couple wants to spend in all, optional.
--   * budget_categories     the couple's themes, with their envelope (null: none
--                           set) and `complete` ("everything is in"): what is
--                           left of the envelope then stops counting.
--                           budget_lines.category now points to one of them by
--                           name, so renaming a theme renames it on its lines
--                           and deleting it leaves them to sort. A line written
--                           with a new theme creates it.
--   * budget_lines          gets planned_amount, for the whole line.
--   * budget_line_moments   the moments of the programme a line is for: none,
--                           one or several.
--   * budget_quotes         can be home-made: no vendor, never signed, with who
--                           makes it and how far it is.
--
-- Why: a wedding is planned from a total and envelopes down to offers, and
-- making something is weighed against buying it. Money has one home (the theme);
-- the moments are only another way to look at the lines.
--
-- Nothing main uses is dropped or renamed: budget_quotes.supplier_id only stops
-- being required, and save_budget_quote reads three more keys, all optional.
--
-- Access: the wedding's team, like the rest of the budget. Nothing for
-- signed-out visitors.
-- ============================================================

create table public.budget_targets (
  wedding_id uuid primary key references public.weddings (id) on delete cascade,
  amount numeric(10, 2) check (amount >= 0),
  updated_at timestamptz not null default now()
);

create table public.budget_categories (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  planned_amount numeric(10, 2) check (planned_amount >= 0),
  complete boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (wedding_id, name)
);
-- One theme per name: two spellings would be two envelopes.
create unique index budget_categories_name_idx on public.budget_categories (wedding_id, lower(name));

-- ---------- the themes already written on the lines ----------
insert into public.budget_categories (wedding_id, name, created_at)
  select distinct on (wedding_id, lower(btrim(category))) wedding_id, btrim(category), created_at
  from public.budget_lines where category is not null
  order by wedding_id, lower(btrim(category)), created_at, id;
update public.budget_lines l set category = c.name
  from public.budget_categories c
  where c.wedding_id = l.wedding_id and lower(c.name) = lower(btrim(l.category)) and l.category <> c.name;

alter table public.budget_lines
  add column planned_amount numeric(10, 2) check (planned_amount >= 0),
  add constraint budget_lines_category_fkey
    foreign key (wedding_id, category) references public.budget_categories (wedding_id, name)
    on update cascade on delete set null (category);
create index budget_lines_category_idx on public.budget_lines (wedding_id, category);

-- A line names its theme: the one known under that name, or a new one. Runs as
-- the person writing the line, so row-level security decides.
create function public._budget_line_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_known text;
begin
  new.category := nullif(btrim(new.category), '');
  if new.category is null then
    return new;
  end if;
  select c.name into v_known from public.budget_categories c
    where c.wedding_id = new.wedding_id and lower(c.name) = lower(new.category);
  if v_known is null then
    insert into public.budget_categories (wedding_id, name) values (new.wedding_id, new.category)
      on conflict do nothing;
  else
    new.category := v_known;
  end if;
  return new;
end;
$$;
create trigger budget_lines_category
  before insert or update of category on public.budget_lines
  for each row execute function public._budget_line_category();

-- ---------- moments ----------
alter table public.guest_page_moments
  add constraint guest_page_moments_id_wedding_key unique (id, wedding_id);

create table public.budget_line_moments (
  line_id uuid not null,
  moment_id uuid not null,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  primary key (line_id, moment_id),
  -- Both sides carry the wedding: a line cannot reach into another one.
  foreign key (line_id, wedding_id) references public.budget_lines (id, wedding_id) on delete cascade,
  foreign key (moment_id, wedding_id) references public.guest_page_moments (id, wedding_id) on delete cascade
);
create index budget_line_moments_moment_idx on public.budget_line_moments (moment_id);
create index budget_line_moments_wedding_idx on public.budget_line_moments (wedding_id);

-- ---------- home-made offers ----------
alter table public.budget_quotes
  alter column supplier_id drop not null,
  add column home_made boolean not null default false,
  add column made_by text check (char_length(btrim(made_by)) between 1 and 80),
  add column progress text not null default 'todo' check (progress in ('todo', 'doing', 'ready')),
  add constraint budget_quotes_vendor_or_home check (home_made = (supplier_id is null)),
  add constraint budget_quotes_home_never_signed check (not home_made or signed_at is null);

-- Same function, with the home-made fields.
create or replace function public.save_budget_quote(p_wedding_id uuid, p_quote jsonb, p_line_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := (p_quote ->> 'id')::uuid;
  v_price numeric := (p_quote ->> 'unit_price')::numeric;
  v_same boolean;
begin
  if coalesce(cardinality(p_line_ids), 0) = 0 or array_position(p_line_ids, null) is not null then
    raise exception 'budget_quote_without_line' using errcode = '23514';
  end if;
  v_same := (select array_agg(ql.line_id order by ql.line_id) from public.budget_quote_lines ql where ql.quote_id = v_id)
    is not distinct from (select array_agg(distinct x order by x) from unnest(p_line_ids) x);

  insert into public.budget_quotes as q
    (id, wedding_id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options, home_made, made_by, progress)
  values (
    v_id, p_wedding_id, (p_quote ->> 'supplier_id')::uuid, p_quote ->> 'name', v_price,
    coalesce((p_quote ->> 'is_flat')::boolean, true) or cardinality(p_line_ids) > 1,
    coalesce((p_quote ->> 'to_confirm')::boolean, false), p_quote ->> 'note',
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'included', '[]'))),
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'options', '[]'))),
    coalesce((p_quote ->> 'home_made')::boolean, false), p_quote ->> 'made_by', coalesce(p_quote ->> 'progress', 'todo')
  )
  on conflict (id) do update set
    supplier_id = excluded.supplier_id, name = excluded.name, unit_price = excluded.unit_price,
    is_flat = excluded.is_flat, to_confirm = excluded.to_confirm, note = excluded.note,
    included = excluded.included, options = excluded.options,
    home_made = excluded.home_made, made_by = excluded.made_by, progress = excluded.progress,
    chosen_at = case when q.signed_at is not null or (v_same and excluded.unit_price is not null) then q.chosen_at end
  where q.wedding_id = p_wedding_id;
  if not found then
    raise exception 'budget_quote_elsewhere' using errcode = '42501';
  end if;

  if not v_same then
    insert into public.budget_quote_lines (quote_id, line_id, wedding_id)
      select distinct v_id, x, p_wedding_id from unnest(p_line_ids) x
        where not exists (select 1 from public.budget_quote_lines ql where ql.quote_id = v_id and ql.line_id = x);
    delete from public.budget_quote_lines ql where ql.quote_id = v_id and ql.line_id <> all (p_line_ids);
  end if;
end;
$$;

-- Adds a theme, or edits the one known as p_name: its lines follow a new name.
-- Runs with the caller's own rights: row-level security decides.
create function public.save_budget_category(
  p_wedding_id uuid, p_name text, p_new_name text, p_planned_amount numeric, p_complete boolean
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.budget_categories set name = btrim(p_new_name), planned_amount = p_planned_amount, complete = p_complete
    where wedding_id = p_wedding_id and lower(name) = lower(btrim(p_name));
  if not found then
    -- Sent twice after a lost answer, it is already there under its new name.
    insert into public.budget_categories as c (wedding_id, name, planned_amount, complete)
      values (p_wedding_id, btrim(p_new_name), p_planned_amount, p_complete)
      on conflict (wedding_id, name) do update set planned_amount = excluded.planned_amount, complete = excluded.complete;
  end if;
end;
$$;

revoke execute on function
  public._budget_line_category(), public.save_budget_quote(uuid, jsonb, uuid[]),
  public.save_budget_category(uuid, text, text, numeric, boolean)
  from public, anon;
grant execute on function
  public.save_budget_quote(uuid, jsonb, uuid[]), public.save_budget_category(uuid, text, text, numeric, boolean)
  to authenticated;

-- ---------- access: the wedding's team ----------
alter table public.budget_targets enable row level security;
alter table public.budget_categories enable row level security;
alter table public.budget_line_moments enable row level security;

create policy "Budget target manageable by team members"
  on public.budget_targets for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
create policy "Budget categories manageable by team members"
  on public.budget_categories for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
create policy "Budget line moments manageable by team members"
  on public.budget_line_moments for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

grant select, insert, update, delete
  on public.budget_targets, public.budget_categories, public.budget_line_moments
  to authenticated;
