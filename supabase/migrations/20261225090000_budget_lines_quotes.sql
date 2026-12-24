-- ============================================================
-- Budget: lines, suppliers, quotes, choice and signature (#152, #172)
--
-- What changes:
--   * budget_lines      one thing the couple pays for ("Ceremony chairs"), its
--                       category and quantity, the quote they chose and when
--                       that quote was signed.
--   * budget_suppliers  who sells it. The delivery fee is theirs, not the
--                       quote's: it is paid once however many lines they get.
--                       Null means the couple does not know it yet, 0 that it
--                       is included.
--   * budget_quotes     a supplier's price for a line. Null means "no price
--                       yet": never stored as 0.
--
-- Why: Budget ran on sample data. A chosen quote is only a plan; it counts as
-- committed once signed. While signed, what was agreed cannot change under it:
-- the quantity, the choice and the quote's price are refused until the
-- signature is taken back.
--
-- Access: the wedding's team, like the rest of the organiser's data. Nothing
-- for signed-out visitors.
-- ============================================================

-- Lines come first: deleting a wedding removes its rows table by table in the
-- order the foreign keys were made, and a signed line must go before the quote
-- it points to.
create table public.budget_lines (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  category text check (char_length(btrim(category)) between 1 and 60),
  quantity integer not null default 1 check (quantity between 1 and 9999),
  chosen_quote_id uuid,
  signed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint budget_lines_signed_needs_choice check (signed_at is null or chosen_quote_id is not null)
);
create index budget_lines_wedding_idx on public.budget_lines (wedding_id);

create table public.budget_suppliers (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  delivery_fee numeric(10, 2) check (delivery_fee >= 0),
  created_at timestamptz not null default now(),
  unique (id, wedding_id)
);
-- One supplier per name: two spellings would count the delivery twice.
create unique index budget_suppliers_name_idx on public.budget_suppliers (wedding_id, lower(btrim(name)));

create table public.budget_quotes (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  line_id uuid not null,
  supplier_id uuid not null,
  unit_price numeric(10, 2) check (unit_price >= 0),
  -- The price is for the whole line, whatever the quantity.
  is_flat boolean not null default false,
  to_confirm boolean not null default false,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  -- Both sides carry the wedding: a quote cannot reach into another one.
  foreign key (line_id, wedding_id) references public.budget_lines (id, wedding_id) on delete cascade,
  foreign key (supplier_id, wedding_id) references public.budget_suppliers (id, wedding_id) on delete cascade,
  unique (id, line_id)
);
create index budget_quotes_wedding_idx on public.budget_quotes (wedding_id);
create index budget_quotes_line_idx on public.budget_quotes (line_id);
create index budget_quotes_supplier_idx on public.budget_quotes (supplier_id);

-- The chosen quote is one of the line's own. Deleting it empties the choice;
-- on a signed line the check above refuses that.
alter table public.budget_lines
  add constraint budget_lines_chosen_quote_fkey
  foreign key (chosen_quote_id, id) references public.budget_quotes (id, line_id)
  on delete set null (chosen_quote_id);
create index budget_lines_chosen_quote_idx on public.budget_lines (chosen_quote_id);

-- ---------- what a signature holds ----------
create function public._budget_line_signature()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.signed_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.signed_at is not null
    and (new.quantity is distinct from old.quantity or new.chosen_quote_id is distinct from old.chosen_quote_id) then
    raise exception 'budget_line_signed' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.budget_quotes q where q.id = new.chosen_quote_id and q.unit_price is not null
  ) then
    raise exception 'budget_quote_without_price' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public._budget_line_signature() from public, anon;

create trigger budget_lines_signature
  before insert or update on public.budget_lines
  for each row execute function public._budget_line_signature();

create function public._budget_quote_signed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.unit_price is distinct from old.unit_price
      or new.is_flat is distinct from old.is_flat
      or new.supplier_id is distinct from old.supplier_id)
    and exists (
      select 1 from public.budget_lines l where l.chosen_quote_id = old.id and l.signed_at is not null
    ) then
    raise exception 'budget_line_signed' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public._budget_quote_signed() from public, anon;

create trigger budget_quotes_signed
  before update on public.budget_quotes
  for each row execute function public._budget_quote_signed();

-- ---------- access: the wedding's team ----------
alter table public.budget_lines enable row level security;
alter table public.budget_suppliers enable row level security;
alter table public.budget_quotes enable row level security;

create policy "Budget lines manageable by team members"
  on public.budget_lines for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

create policy "Budget suppliers manageable by team members"
  on public.budget_suppliers for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

create policy "Budget quotes manageable by team members"
  on public.budget_quotes for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

grant select, insert, update, delete
  on public.budget_lines, public.budget_suppliers, public.budget_quotes
  to authenticated;
