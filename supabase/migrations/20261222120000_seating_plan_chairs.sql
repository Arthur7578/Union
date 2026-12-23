-- ============================================================
-- Seating plan: chairs, the couple's own seats, wishes and the room (#175)
--
-- What changes:
--   * guests.seat_index / seat_locked      the chair at the table, numbered
--                               clockwise from 0, and whether Union must
--                               leave the guest there. A guest can have a
--                               table and no chair yet (set from their record).
--   * seating_tables.ends / one_side / rotation / note   chairs at both ends
--                               of a rectangular table, chairs on one side
--                               only, its angle in the room, a note for the
--                               venue.
--   * couple_seats              where the couple sits. They are not guests
--                               (two first names on the wedding), so a seat
--                               of their own keeps them out of invitations,
--                               reminders and exports.
--   * seating_wishes            pairs to seat near each other ('near'), at
--                               different tables ('apart'), and partners the
--                               couple chose to separate ('split', so the
--                               plan stops warning about them).
--   * seating_elements          what else is in the room: dance floor, bar…
--   * seating_plans             one row per wedding: the most people a table
--                               takes, and a revision number.
--   * weddings.ceremony_chairs_per_side   how many chairs a row has on each
--                               side of the aisle; the ceremony page works out
--                               the number of rows from the replies.
--   * save_seating_plan()       writes a whole change in one transaction and
--                               refuses it if someone else saved in between.
--
-- Why: today each guest is seated by a separate request, to a table only.
-- The couple chooses chairs, Union proposes a plan that moves many people at
-- once, and "undo" must put everything back.
--
-- Who sees what: the wedding's team only, through row level security.
-- Guests and signed-out visitors get nothing. "Keep apart" wishes are
-- sensitive: never expose them to a guest RPC.
--
-- Additive only: main keeps working with it applied. When a guest's table
-- changes without a chair (the guest record does that), a trigger clears the
-- old chair.
-- ============================================================

-- ---------- chairs ----------
alter table public.guests
  add column if not exists seat_index smallint,
  add column if not exists seat_locked boolean not null default false;

alter table public.guests
  add constraint guests_seat_index_check check (seat_index between 0 and 39),
  add constraint guests_seat_needs_table_check
    check (seating_table_id is not null or (seat_index is null and not seat_locked));

create unique index guests_one_per_chair
  on public.guests (seating_table_id, seat_index)
  where seat_index is not null;

-- Changing the table alone frees the chair; leaving the table frees both.
-- Also runs when a deleted table sets its guests' seating_table_id to null.
create or replace function public._guest_chair_follows_table()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.seating_table_id is null then
    new.seat_index := null;
    new.seat_locked := false;
  elsif new.seating_table_id is distinct from old.seating_table_id
    and new.seat_index is not distinct from old.seat_index then
    new.seat_index := null;
    new.seat_locked := false;
  end if;
  return new;
end;
$$;
revoke execute on function public._guest_chair_follows_table() from public, anon;

create trigger guests_chair_follows_table
  before update of seating_table_id on public.guests
  for each row execute function public._guest_chair_follows_table();

-- ---------- the ceremony ----------
alter table public.weddings
  add column if not exists ceremony_chairs_per_side smallint not null default 5;
alter table public.weddings
  add constraint weddings_ceremony_chairs_check check (ceremony_chairs_per_side between 1 and 20);

-- ---------- tables ----------
alter table public.seating_tables
  add column if not exists ends boolean not null default false,
  add column if not exists one_side boolean not null default false,
  add column if not exists rotation smallint not null default 0,
  add column if not exists note text;

alter table public.seating_tables
  add constraint seating_tables_rotation_check check (rotation between 0 and 359),
  add constraint seating_tables_note_check check (char_length(note) <= 200);

-- ---------- the couple's seats ----------
create table public.couple_seats (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  partner smallint not null check (partner in (1, 2)),
  seating_table_id uuid not null references public.seating_tables (id) on delete cascade,
  seat_index smallint not null check (seat_index between 0 and 39),
  seat_locked boolean not null default false,
  primary key (wedding_id, partner),
  unique (seating_table_id, seat_index)
);

-- ---------- wishes ----------
create table public.seating_wishes (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_a uuid not null references public.guests (id) on delete cascade,
  guest_b uuid not null references public.guests (id) on delete cascade,
  kind text not null check (kind in ('near', 'apart', 'split')),
  created_at timestamptz not null default now(),
  -- One wish per pair, whichever guest was picked first.
  primary key (guest_a, guest_b),
  check (guest_a < guest_b)
);
create index seating_wishes_wedding_idx on public.seating_wishes (wedding_id);
create index seating_wishes_guest_b_idx on public.seating_wishes (guest_b);

-- ---------- the room ----------
create table public.seating_elements (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  kind text not null check (kind in
    ('dance', 'bar', 'dj', 'buffet', 'toilets', 'entrance', 'exit', 'smoking', 'kitchen')),
  x_pct numeric not null default 50 check (x_pct between 0 and 100),
  y_pct numeric not null default 50 check (y_pct between 0 and 100),
  rotation smallint not null default 0 check (rotation between 0 and 359)
);
create index seating_elements_wedding_idx on public.seating_elements (wedding_id);

-- ---------- the plan itself ----------
create table public.seating_plans (
  wedding_id uuid primary key references public.weddings (id) on delete cascade,
  revision integer not null default 0,
  max_per_table smallint not null default 8 check (max_per_table between 2 and 20),
  updated_at timestamptz not null default now()
);

-- ---------- access: the wedding's team ----------
alter table public.couple_seats enable row level security;
alter table public.seating_wishes enable row level security;
alter table public.seating_elements enable row level security;
alter table public.seating_plans enable row level security;

create policy "Couple seats manageable by team members"
  on public.couple_seats for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check (
    (select union_private.can_access_wedding(wedding_id))
    and exists (
      select 1 from public.seating_tables t
      where t.id = seating_table_id and t.wedding_id = couple_seats.wedding_id
    )
  );

create policy "Seating wishes manageable by team members"
  on public.seating_wishes for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check (
    (select union_private.can_access_wedding(wedding_id))
    and (
      select count(*) from public.guests g
      where g.id in (guest_a, guest_b) and g.wedding_id = seating_wishes.wedding_id
    ) = 2
  );

create policy "Seating elements manageable by team members"
  on public.seating_elements for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

create policy "Seating plans manageable by team members"
  on public.seating_plans for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

grant select, insert, update, delete
  on public.couple_seats, public.seating_wishes, public.seating_elements, public.seating_plans
  to authenticated;

-- ---------- saving ----------
-- p_change:
--   max_per_table   int
--   tables          every table of the plan
--   tables_deleted  ids
--   guests          only the guests whose seat changed: {id, table, seat, locked}
--   couple          both partners' seats, when they have one
--   wishes          every wish
--   elements        every element of the room
-- Runs with the caller's rights: row level security decides, as for a direct
-- write.
create or replace function public.save_seating_plan(
  p_wedding_id uuid,
  p_revision integer,
  p_change jsonb
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_revision integer;
begin
  if not union_private.can_access_wedding(p_wedding_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  insert into public.seating_plans (wedding_id) values (p_wedding_id)
  on conflict (wedding_id) do nothing;

  update public.seating_plans
     set revision = revision + 1,
         max_per_table = coalesce((p_change ->> 'max_per_table')::smallint, max_per_table),
         updated_at = now()
   where wedding_id = p_wedding_id and revision = p_revision
  returning revision into v_revision;
  if v_revision is null then
    -- PostgREST answers HTTP 409 for PT409.
    raise exception 'seating_plan_changed' using errcode = 'PT409';
  end if;

  delete from public.seating_tables t
   where t.wedding_id = p_wedding_id
     and t.id in (select x::uuid from jsonb_array_elements_text(coalesce(p_change -> 'tables_deleted', '[]')) x);

  -- Only one head table per wedding: clear it before moving the flag.
  update public.seating_tables set is_head = false
   where wedding_id = p_wedding_id and is_head;

  insert into public.seating_tables as t
    (id, wedding_id, name, shape, capacity, ends, one_side, is_head, x_pct, y_pct, rotation, note, sort_order)
  select r.id, p_wedding_id, r.name, r.shape, r.capacity, r.ends, r.one_side, r.is_head,
         r.x_pct, r.y_pct, r.rotation, nullif(btrim(r.note), ''), r.sort_order
    from jsonb_to_recordset(coalesce(p_change -> 'tables', '[]')) as r(
      id uuid, name text, shape text, capacity int, ends boolean, one_side boolean, is_head boolean,
      x_pct numeric, y_pct numeric, rotation smallint, note text, sort_order int)
  on conflict (id) do update set
    name = excluded.name, shape = excluded.shape, capacity = excluded.capacity,
    ends = excluded.ends, one_side = excluded.one_side, is_head = excluded.is_head,
    x_pct = excluded.x_pct, y_pct = excluded.y_pct, rotation = excluded.rotation,
    note = excluded.note, sort_order = excluded.sort_order
  where t.wedding_id = p_wedding_id;

  -- Everyone who moves stands up first, so two guests can swap chairs.
  update public.guests g set seat_index = null, seat_locked = false
   where g.wedding_id = p_wedding_id
     and g.id in (select (x ->> 'id')::uuid from jsonb_array_elements(coalesce(p_change -> 'guests', '[]')) x);
  update public.guests g
     set seating_table_id = r."table", seat_index = r.seat, seat_locked = coalesce(r.locked, false)
    from jsonb_to_recordset(coalesce(p_change -> 'guests', '[]')) as r(
      id uuid, "table" uuid, seat smallint, locked boolean)
   where g.id = r.id and g.wedding_id = p_wedding_id;

  delete from public.couple_seats where wedding_id = p_wedding_id;
  insert into public.couple_seats (wedding_id, partner, seating_table_id, seat_index, seat_locked)
  select p_wedding_id, r.partner, r."table", r.seat, coalesce(r.locked, false)
    from jsonb_to_recordset(coalesce(p_change -> 'couple', '[]')) as r(
      partner smallint, "table" uuid, seat smallint, locked boolean);

  delete from public.seating_wishes where wedding_id = p_wedding_id;
  insert into public.seating_wishes (wedding_id, guest_a, guest_b, kind)
  select p_wedding_id, least(r.a, r.b), greatest(r.a, r.b), r.kind
    from jsonb_to_recordset(coalesce(p_change -> 'wishes', '[]')) as r(a uuid, b uuid, kind text);

  delete from public.seating_elements where wedding_id = p_wedding_id;
  insert into public.seating_elements (id, wedding_id, kind, x_pct, y_pct, rotation)
  select r.id, p_wedding_id, r.kind, r.x_pct, r.y_pct, r.rotation
    from jsonb_to_recordset(coalesce(p_change -> 'elements', '[]')) as r(
      id uuid, kind text, x_pct numeric, y_pct numeric, rotation smallint);

  -- What no single constraint can say: a seat is at one of this wedding's
  -- tables, on a chair that exists, and not shared with one of the couple.
  if exists (
    select 1
      from public.guests g
      join jsonb_array_elements(coalesce(p_change -> 'guests', '[]')) x on (x ->> 'id')::uuid = g.id
      left join public.seating_tables t on t.id = g.seating_table_id and t.wedding_id = p_wedding_id
     where g.wedding_id = p_wedding_id and g.seating_table_id is not null
       and (t.id is null or g.seat_index >= t.capacity)
  ) or exists (
    select 1
      from public.couple_seats c
      left join public.seating_tables t on t.id = c.seating_table_id and t.wedding_id = p_wedding_id
     where c.wedding_id = p_wedding_id and (t.id is null or c.seat_index >= t.capacity)
  ) or exists (
    select 1
      from public.couple_seats c
      join public.guests g on g.seating_table_id = c.seating_table_id and g.seat_index = c.seat_index
     where c.wedding_id = p_wedding_id
  ) then
    raise exception 'seating_plan_invalid_seat' using errcode = '23514';
  end if;

  return v_revision;
end;
$$;

revoke execute on function public.save_seating_plan(uuid, integer, jsonb) from public, anon;
grant execute on function public.save_seating_plan(uuid, integer, jsonb) to authenticated;
