-- ============================================================
-- Budget: quotes over several lines, services, what a quote includes (#172)
--
-- What changes:
--   * budget_quote_lines  the lines a quote covers. One price can cover several
--                         lines (a package); it is never split between them.
--   * budget_quotes       now holds the choice and the signature (chosen_at,
--                         signed_at): a package is taken whole or not at all.
--                         Also gets a name (a vendor can make several offers),
--                         what it includes and its options.
--   * budget_lines        gets a service ("flowers"), next to the couple's own
--                         category; loses chosen_quote_id and signed_at.
--   * budget_suppliers    gets services, for a vendor with no offer yet.
--
-- Why: a vendor's package cannot always be split, and part of it has another
-- price: that is another offer. Two offers sharing a line exclude each other,
-- so a line never counts twice.
--
-- Columns dropped here came with 20261225160000 on the same branch; nothing on
-- main reads them. Existing quotes, choices and signatures are carried over.
--
-- Access: unchanged, the wedding's team. Nothing for signed-out visitors.
-- ============================================================

create table public.budget_quote_lines (
  quote_id uuid not null,
  line_id uuid not null,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  primary key (quote_id, line_id),
  -- Both sides carry the wedding: a quote cannot reach into another one.
  foreign key (line_id, wedding_id) references public.budget_lines (id, wedding_id) on delete cascade
);
create index budget_quote_lines_line_idx on public.budget_quote_lines (line_id);
create index budget_quote_lines_wedding_idx on public.budget_quote_lines (wedding_id);

alter table public.budget_quotes
  add column name text check (char_length(btrim(name)) between 1 and 80),
  add column included text[] not null default '{}' check (cardinality(included) <= 40),
  add column options text[] not null default '{}' check (cardinality(options) <= 40),
  add column chosen_at timestamptz,
  add column signed_at timestamptz,
  add constraint budget_quotes_id_wedding_key unique (id, wedding_id);
alter table public.budget_quote_lines
  add constraint budget_quote_lines_quote_fkey
  foreign key (quote_id, wedding_id) references public.budget_quotes (id, wedding_id) on delete cascade;

-- A code from SERVICES (packages/shared/src/budget.ts); one the app does not
-- know shows as "other".
alter table public.budget_lines
  add column service text check (service ~ '^[a-z_]{1,30}$');
alter table public.budget_suppliers
  add column services text[] not null default '{}' check (cardinality(services) <= 30);

-- ---------- carry over what is there ----------
insert into public.budget_quote_lines (quote_id, line_id, wedding_id)
  select id, line_id, wedding_id from public.budget_quotes;
-- A choice without a price could be stored before; it is not one.
update public.budget_quotes q
  set chosen_at = coalesce(l.signed_at, now()), signed_at = l.signed_at
  from public.budget_lines l
  where l.chosen_quote_id = q.id and q.unit_price is not null;

drop trigger budget_lines_signature on public.budget_lines;
drop function public._budget_line_signature();
drop trigger budget_quotes_signed on public.budget_quotes;
drop function public._budget_quote_signed();
alter table public.budget_lines
  drop column chosen_quote_id,
  drop column signed_at;
alter table public.budget_quotes
  drop column line_id;

alter table public.budget_quotes
  add constraint budget_quotes_chosen_has_price check (chosen_at is null or unit_price is not null),
  add constraint budget_quotes_signed_is_chosen check (signed_at is null or chosen_at is not null);

-- ---------- what a signature holds ----------
-- The price, the vendor, the lines covered and their quantity: refused until
-- the signature is taken back. Deleting the whole wedding goes through.
create function public._budget_quote_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.signed_at is not null and exists (select 1 from public.weddings w where w.id = old.wedding_id) then
      raise exception 'budget_quote_signed' using errcode = '23514';
    end if;
    return old;
  end if;
  if old.signed_at is not null and new.signed_at is not null
    and (new.unit_price, new.is_flat, new.supplier_id, new.chosen_at)
      is distinct from (old.unit_price, old.is_flat, old.supplier_id, old.chosen_at) then
    raise exception 'budget_quote_signed' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger budget_quotes_guard
  before update or delete on public.budget_quotes
  for each row execute function public._budget_quote_guard();

create function public._budget_line_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.quantity is not distinct from old.quantity then
    return new;
  end if;
  if exists (
    select 1 from public.budget_quote_lines ql
      join public.budget_quotes q on q.id = ql.quote_id
      join public.weddings w on w.id = q.wedding_id
      where ql.line_id = old.id and q.signed_at is not null
  ) then
    raise exception 'budget_quote_signed' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    return new;
  end if;
  -- A quote for this line alone goes with it. A package stays for its other
  -- lines, at a price the vendor may well change.
  update public.budget_quotes q set to_confirm = true
    where q.id in (select ql.quote_id from public.budget_quote_lines ql where ql.line_id = old.id)
      and exists (select 1 from public.budget_quote_lines o where o.quote_id = q.id and o.line_id <> old.id);
  delete from public.budget_quotes q
    where q.id in (select ql.quote_id from public.budget_quote_lines ql where ql.line_id = old.id)
      and not exists (select 1 from public.budget_quote_lines o where o.quote_id = q.id and o.line_id <> old.id);
  return old;
end;
$$;
create trigger budget_lines_guard
  before update of quantity or delete on public.budget_lines
  for each row execute function public._budget_line_guard();

create function public._budget_quote_lines_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.budget_quotes q
      join public.weddings w on w.id = q.wedding_id
      where q.id = case when tg_op = 'DELETE' then old.quote_id else new.quote_id end and q.signed_at is not null
  ) then
    raise exception 'budget_quote_signed' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger budget_quote_lines_guard
  before insert or update or delete on public.budget_quote_lines
  for each row execute function public._budget_quote_lines_guard();

-- ---------- one chosen quote per line ----------
create function public._budget_check_choice(p_quote_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Two people choosing at once wait for each other here.
  perform 1 from public.budget_lines l
    where l.id in (select ql.line_id from public.budget_quote_lines ql where ql.quote_id = p_quote_id)
    order by l.id for update;
  if exists (
    select 1 from public.budget_quote_lines mine
      join public.budget_quotes q on q.id = mine.quote_id and q.chosen_at is not null
      join public.budget_quote_lines theirs on theirs.line_id = mine.line_id and theirs.quote_id <> mine.quote_id
      join public.budget_quotes other on other.id = theirs.quote_id and other.chosen_at is not null
      where mine.quote_id = p_quote_id
  ) then
    raise exception 'budget_line_already_chosen' using errcode = '23514';
  end if;
end;
$$;

create function public._budget_one_choice()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'budget_quotes' then
    if new.chosen_at is not null then
      perform public._budget_check_choice(new.id);
    end if;
  else
    perform public._budget_check_choice(new.quote_id);
  end if;
  return null;
end;
$$;
create trigger budget_quotes_one_choice
  after insert or update of chosen_at on public.budget_quotes
  for each row execute function public._budget_one_choice();
create trigger budget_quote_lines_one_choice
  after insert or update on public.budget_quote_lines
  for each row execute function public._budget_one_choice();

-- ---------- what the app calls ----------
-- Both run with the caller's own rights: row-level security decides.

-- Adds or edits a quote with the lines it covers, in one go. Covering other
-- lines, or losing its price, takes the choice back.
create function public.save_budget_quote(p_wedding_id uuid, p_quote jsonb, p_line_ids uuid[])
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
    (id, wedding_id, supplier_id, name, unit_price, is_flat, to_confirm, note, included, options)
  values (
    v_id, p_wedding_id, (p_quote ->> 'supplier_id')::uuid, p_quote ->> 'name', v_price,
    coalesce((p_quote ->> 'is_flat')::boolean, true) or cardinality(p_line_ids) > 1,
    coalesce((p_quote ->> 'to_confirm')::boolean, false), p_quote ->> 'note',
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'included', '[]'))),
    array(select jsonb_array_elements_text(coalesce(p_quote -> 'options', '[]')))
  )
  on conflict (id) do update set
    supplier_id = excluded.supplier_id, name = excluded.name, unit_price = excluded.unit_price,
    is_flat = excluded.is_flat, to_confirm = excluded.to_confirm, note = excluded.note,
    included = excluded.included, options = excluded.options,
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

-- Chooses a quote in place of any other chosen for the same lines. One that is
-- signed is not replaced: its signature must be taken back first.
create function public.choose_budget_quote(p_quote_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.budget_lines l
    where l.id in (select ql.line_id from public.budget_quote_lines ql where ql.quote_id = p_quote_id)
    order by l.id for update;
  update public.budget_quotes q set chosen_at = null
    where q.id <> p_quote_id and q.chosen_at is not null and q.signed_at is null
      and exists (
        select 1 from public.budget_quote_lines theirs
          join public.budget_quote_lines mine on mine.line_id = theirs.line_id and mine.quote_id = p_quote_id
          where theirs.quote_id = q.id
      );
  update public.budget_quotes set chosen_at = coalesce(chosen_at, now()) where id = p_quote_id;
  if not found then
    raise exception 'budget_quote_gone' using errcode = '23503';
  end if;
end;
$$;

revoke execute on function
  public._budget_quote_guard(), public._budget_line_guard(), public._budget_quote_lines_guard(),
  public._budget_one_choice(), public._budget_check_choice(uuid),
  public.save_budget_quote(uuid, jsonb, uuid[]), public.choose_budget_quote(uuid)
  from public, anon;
-- The check runs inside triggers, as the person making the change.
grant execute on function
  public._budget_check_choice(uuid), public.save_budget_quote(uuid, jsonb, uuid[]), public.choose_budget_quote(uuid)
  to authenticated;

-- ---------- access: the wedding's team ----------
alter table public.budget_quote_lines enable row level security;
create policy "Budget quote lines manageable by team members"
  on public.budget_quote_lines for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
grant select, insert, update, delete on public.budget_quote_lines to authenticated;
