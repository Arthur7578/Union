-- ============================================================
-- Vendor page and payments
--
-- What changes:
--   * budget_suppliers          gets where they are based, their website and
--                               the couple's own note.
--   * budget_supplier_contacts  the people to call at a vendor: name, role,
--                               phone, email. At least one of the last three
--                               or a name.
--   * budget_payments           what is paid or to pay: a label, an amount, a
--                               day to pay by, who pays (a name as typed: a
--                               parent who pays has no account), a note.
--                               - status    due, check (to be checked), paid.
--                               - paid_on   the day it was paid, when known.
--                               - supplier_id, or line_id for money paid with
--                                 no vendor (a dress bought in a shop,
--                                 materials for something home-made), or
--                                 neither. Never both: with a vendor, a payment
--                                 is for their whole quote.
--
-- Why: a quote says what is owed; the couple also needs what is paid, what is
-- left, when, and by whom. A payment never changes what is committed.
--
-- Money already paid is never erased along with something else: a vendor with
-- a paid payment cannot be deleted before it, and deleting a line keeps what
-- was paid for it.
--
-- Nothing main uses is dropped or renamed.
--
-- Access: the wedding's team. Nothing for signed-out visitors, and nothing for
-- guests: a vendor's phone and email are the organisers' only.
-- ============================================================

alter table public.budget_suppliers
  add column place text check (char_length(btrim(place)) between 1 and 120),
  add column website text check (char_length(btrim(website)) between 1 and 300),
  add column note text check (char_length(btrim(note)) between 1 and 2000);

create table public.budget_supplier_contacts (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  supplier_id uuid not null,
  name text check (char_length(btrim(name)) between 1 and 80),
  role text check (char_length(btrim(role)) between 1 and 80),
  phone text check (char_length(btrim(phone)) between 1 and 40),
  email text check (char_length(btrim(email)) between 3 and 254),
  created_at timestamptz not null default now(),
  constraint budget_supplier_contacts_not_empty check (coalesce(name, phone, email) is not null),
  -- Both sides carry the wedding: a contact cannot reach into another one.
  foreign key (supplier_id, wedding_id) references public.budget_suppliers (id, wedding_id) on delete cascade
);
create index budget_supplier_contacts_wedding_idx on public.budget_supplier_contacts (wedding_id);
create index budget_supplier_contacts_supplier_idx on public.budget_supplier_contacts (supplier_id);

create table public.budget_payments (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  supplier_id uuid,
  line_id uuid,
  label text not null check (char_length(btrim(label)) between 1 and 80),
  amount numeric(10, 2) not null check (amount > 0),
  due_on date,
  status text not null default 'due' check (status in ('due', 'check', 'paid')),
  paid_on date,
  payer_name text check (char_length(btrim(payer_name)) between 1 and 60),
  note text check (char_length(btrim(note)) between 1 and 500),
  created_at timestamptz not null default now(),
  constraint budget_payments_one_reason check (supplier_id is null or line_id is null),
  constraint budget_payments_paid_on_when_paid check (paid_on is null or status = 'paid'),
  foreign key (supplier_id, wedding_id) references public.budget_suppliers (id, wedding_id) on delete cascade,
  foreign key (line_id, wedding_id) references public.budget_lines (id, wedding_id) on delete set null (line_id)
);
create index budget_payments_wedding_idx on public.budget_payments (wedding_id);
create index budget_payments_supplier_idx on public.budget_payments (supplier_id);
create index budget_payments_line_idx on public.budget_payments (line_id);

-- Deleting the whole wedding goes through.
create function public._budget_supplier_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.budget_payments p where p.supplier_id = old.id and p.status = 'paid')
    and exists (select 1 from public.weddings w where w.id = old.wedding_id) then
    raise exception 'budget_supplier_paid' using errcode = '23514';
  end if;
  return old;
end;
$$;
revoke execute on function public._budget_supplier_guard() from public, anon;

create trigger budget_suppliers_guard
  before delete on public.budget_suppliers
  for each row execute function public._budget_supplier_guard();

-- ---------- access: the wedding's team ----------
alter table public.budget_supplier_contacts enable row level security;
alter table public.budget_payments enable row level security;

create policy "Vendor contacts manageable by team members"
  on public.budget_supplier_contacts for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

create policy "Budget payments manageable by team members"
  on public.budget_payments for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

grant select, insert, update, delete
  on public.budget_supplier_contacts, public.budget_payments
  to authenticated;
