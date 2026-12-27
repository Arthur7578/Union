-- ============================================================
-- Stays: the rooms and beds of a place
--
-- What changes:
--   * stay_rooms   a room of a place (room_blocks): its name, a private note.
--   * stay_beds    a bed of a room: its kind and how many people it sleeps.
--                  Real rows with ids that do not change when the room is
--                  edited, so a bed can be pointed at later (#225).
--   * guests.stay_room_id, guests.stay_bed_id: the room, then the bed, inside
--     the place they are assigned to. Both stay empty as long as the couple
--     wants: a guest in the house without a room yet is a normal state.
--   * save_stay_rooms(place, rooms) writes rooms with their beds in one go.
--   * Merging two guests carries the room and the bed over.
--
-- Why: a family house needs more than a number of people. The beds are the
-- detail of that number, not a second count: once a place has beds its
-- capacity is theirs, otherwise room_blocks.capacity_people (packages/shared/
-- src/stays.ts).
--
-- A bed is never someone else's by accident: changing the place empties the
-- room and the bed, changing the room empties the bed, and the foreign keys
-- refuse a room of another place or a bed of another room. A room can hold
-- more people than it has beds for; the page says so, nothing is refused.
--
-- Access: the wedding's team. Nothing for signed-out visitors, and no guest
-- function returns any of this.
-- Additive only: main keeps working with it applied.
-- ============================================================

alter table public.room_blocks
  add constraint room_blocks_id_wedding_key unique (id, wedding_id);

create table public.stay_rooms (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  room_block_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  note text check (char_length(note) <= 300),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  -- Both sides carry the wedding: a room cannot reach into another one.
  foreign key (room_block_id, wedding_id) references public.room_blocks (id, wedding_id) on delete cascade,
  unique (id, wedding_id),
  unique (id, room_block_id)
);
create index stay_rooms_room_block_idx on public.stay_rooms (room_block_id);
create index stay_rooms_wedding_idx on public.stay_rooms (wedding_id);

create table public.stay_beds (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  room_id uuid not null,
  -- A code from BED_KINDS (packages/shared/src/stays.ts); one the app does not
  -- know shows as "other".
  kind text not null check (kind ~ '^[a-z_]{1,30}$'),
  sleeps integer not null check (sleeps between 1 and 20),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (room_id, wedding_id) references public.stay_rooms (id, wedding_id) on delete cascade,
  unique (id, room_id)
);
create index stay_beds_room_idx on public.stay_beds (room_id);
create index stay_beds_wedding_idx on public.stay_beds (wedding_id);

alter table public.guests
  add column stay_room_id uuid,
  add column stay_bed_id uuid,
  -- A foreign key with an empty column checks nothing: these two do.
  add constraint guests_room_needs_place check (stay_room_id is null or room_block_id is not null),
  add constraint guests_bed_needs_room check (stay_bed_id is null or stay_room_id is not null),
  add constraint guests_stay_room_fkey foreign key (stay_room_id, room_block_id)
    references public.stay_rooms (id, room_block_id) on delete set null (stay_room_id),
  add constraint guests_stay_bed_fkey foreign key (stay_bed_id, stay_room_id)
    references public.stay_beds (id, room_id) on delete set null (stay_bed_id);
create index guests_stay_room_idx on public.guests (stay_room_id);
create index guests_stay_bed_idx on public.guests (stay_bed_id);

-- ---------- a guest who moves leaves their bed ----------
-- Whoever moves them: this page, the guest's record, a merge, or the place or
-- room being deleted.
create function public._guest_leaves_bed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.room_block_id is null
    or (new.room_block_id is distinct from old.room_block_id and new.stay_room_id is not distinct from old.stay_room_id) then
    new.stay_room_id := null;
  end if;
  if new.stay_room_id is null
    or (new.stay_room_id is distinct from old.stay_room_id and new.stay_bed_id is not distinct from old.stay_bed_id) then
    new.stay_bed_id := null;
  end if;
  return new;
end;
$$;
create trigger guests_leave_bed
  before update of room_block_id, stay_room_id on public.guests
  for each row execute function public._guest_leaves_bed();

-- ---------- access: the wedding's team ----------
alter table public.stay_rooms enable row level security;
alter table public.stay_beds enable row level security;
create policy "Stay rooms manageable by team members"
  on public.stay_rooms for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
create policy "Stay beds manageable by team members"
  on public.stay_beds for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
grant select, insert, update, delete on public.stay_rooms, public.stay_beds to authenticated;

-- ---------- write rooms with their beds ----------
-- p_rooms: [{ id, name, note, sort_order, beds: [{ id, kind, sleeps }] }].
-- The ids come from the app. A room that exists is updated and its beds become
-- the ones given: those kept keep their id and their people, the others go.
-- One transaction, so a room is never left without its beds (its place would
-- show the wrong capacity). Runs as the caller: the policies above decide.
create function public.save_stay_rooms(p_room_block_id uuid, p_rooms jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_wedding uuid;
  v_room jsonb;
  v_id uuid;
begin
  select wedding_id into v_wedding from public.room_blocks where id = p_room_block_id;
  if v_wedding is null then
    raise exception 'stay_gone' using errcode = '23503';
  end if;
  if jsonb_typeof(p_rooms) is distinct from 'array' or jsonb_array_length(p_rooms) not between 1 and 50 then
    raise exception 'stay_rooms_invalid' using errcode = '22023';
  end if;

  for v_room in select value from jsonb_array_elements(p_rooms) loop
    v_id := (v_room ->> 'id')::uuid;
    insert into public.stay_rooms as r (id, wedding_id, room_block_id, name, note, sort_order)
    values (
      v_id, v_wedding, p_room_block_id, btrim(v_room ->> 'name'),
      nullif(btrim(v_room ->> 'note'), ''), coalesce((v_room ->> 'sort_order')::int, 0)
    )
    on conflict (id) do update
      set name = excluded.name, note = excluded.note, sort_order = excluded.sort_order
      where r.room_block_id = excluded.room_block_id;
    if not found then
      raise exception 'stay_room_elsewhere' using errcode = '23503';
    end if;

    delete from public.stay_beds b
     where b.room_id = v_id
       and not exists (
         select 1 from jsonb_array_elements(coalesce(v_room -> 'beds', '[]')) x where (x ->> 'id')::uuid = b.id
       );
    insert into public.stay_beds as b (id, wedding_id, room_id, kind, sleeps, sort_order)
    select (x.value ->> 'id')::uuid, v_wedding, v_id, x.value ->> 'kind', (x.value ->> 'sleeps')::int, x.ordinality
      from jsonb_array_elements(coalesce(v_room -> 'beds', '[]')) with ordinality x
    on conflict (id) do update
      set kind = excluded.kind, sleeps = excluded.sleeps, sort_order = excluded.sort_order
      where b.room_id = excluded.room_id;
  end loop;
end;
$$;

-- ---------- merging two guests ----------
-- Called just before _merge_guests, by the two functions that merge. Kept out
-- of _merge_guests, which is rewritten whole each time something is added to
-- it: this holds whichever version is in place.
-- The kept guest's own place, room and bed win. They take the other's only
-- where they say nothing: the whole of it when they have no place, the room
-- when both are in the same place, the bed when both are in the same room.
create function public._merge_guest_bed(p_source_id uuid, p_target_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.guests t
     set room_block_id = s.room_block_id, stay_room_id = s.stay_room_id, stay_bed_id = s.stay_bed_id
    from public.guests s
   where s.id = p_source_id and t.id = p_target_id and s.id <> t.id
     and s.wedding_id = t.wedding_id
     and s.stay_room_id is not null
     and not t.own_lodging
     and (t.room_block_id is null or t.room_block_id = s.room_block_id)
     and (t.stay_room_id is null or t.stay_room_id = s.stay_room_id)
     and t.stay_bed_id is null;
$$;

-- The same function as in 20261009231844, plus the line about the bed.
create or replace function public.owner_merge_guests(
  p_source_guest_id uuid,
  p_target_guest_id uuid,
  p_target_overrides jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source public.guests%rowtype;
  v_target public.guests%rowtype;
  v_merged uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select * into v_source from public.guests where id = p_source_guest_id;
  select * into v_target from public.guests where id = p_target_guest_id;
  if v_source.id is null or v_target.id is null then
    raise exception 'Unknown source or target guest';
  end if;
  if v_source.wedding_id <> v_target.wedding_id then
    raise exception 'Guests belong to different weddings';
  end if;

  if not union_private.can_access_wedding(v_source.wedding_id) then
    raise exception 'Not authorised';
  end if;

  if p_target_overrides is not null and jsonb_typeof(p_target_overrides) = 'object' then
    update public.guests set
      first_name  = case when p_target_overrides ? 'first_name'
                         then nullif(trim(coalesce(p_target_overrides ->> 'first_name', '')), '')
                         else first_name end,
      last_name   = case when p_target_overrides ? 'last_name'
                         then nullif(trim(coalesce(p_target_overrides ->> 'last_name', '')), '')
                         else last_name end,
      email       = case when p_target_overrides ? 'email'
                         then nullif(trim(coalesce(p_target_overrides ->> 'email', '')), '')
                         else email end,
      phone       = case when p_target_overrides ? 'phone'
                         then nullif(trim(coalesce(p_target_overrides ->> 'phone', '')), '')
                         else phone end,
      age_years   = case when p_target_overrides ? 'age_years'
                         then nullif(p_target_overrides ->> 'age_years', '')::int
                         else age_years end,
      role        = case when p_target_overrides ? 'role'
                         then nullif(trim(coalesce(p_target_overrides ->> 'role', '')), '')
                         else role end,
      notes       = case when p_target_overrides ? 'notes'
                         then nullif(trim(coalesce(p_target_overrides ->> 'notes', '')), '')
                         else notes end,
      guest_group = case when p_target_overrides ? 'guest_group'
                         then nullif(trim(coalesce(p_target_overrides ->> 'guest_group', '')), '')
                         else guest_group end
    where id = v_target.id;

    -- For fields that _merge_guests folds via COALESCE(target,
    -- source), null out source's copy so a user-chosen null on the
    -- target actually sticks. first_name isn't in that COALESCE list,
    -- so target's override is already final for it.
    update public.guests set
      last_name   = case when p_target_overrides ? 'last_name'   then null else last_name   end,
      email       = case when p_target_overrides ? 'email'       then null else email       end,
      phone       = case when p_target_overrides ? 'phone'       then null else phone       end,
      age_years   = case when p_target_overrides ? 'age_years'   then null else age_years   end,
      role        = case when p_target_overrides ? 'role'        then null else role        end,
      notes       = case when p_target_overrides ? 'notes'       then null else notes       end,
      guest_group = case when p_target_overrides ? 'guest_group' then null else guest_group end
    where id = v_source.id;
  end if;

  perform public._merge_guest_bed(p_source_guest_id, p_target_guest_id);
  v_merged := public._merge_guests(p_source_guest_id, p_target_guest_id);
  return jsonb_build_object('status', 'merged', 'guest_id', v_merged);
end;
$$;

-- The same function as in 0012, plus the line about the bed.
create or replace function public.rsvp_merge_into(
  p_token uuid,
  p_target_guest_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source_id uuid;
  v_target    public.guests%rowtype;
  v_merged    uuid;
begin
  select id into v_source_id from public.guests where invite_token = p_token;
  if v_source_id is null then
    raise exception 'Invalid invitation token';
  end if;

  select * into v_target from public.guests where id = p_target_guest_id;
  if v_target.id is null then
    raise exception 'Unknown merge target';
  end if;

  perform public._merge_guest_bed(v_source_id, p_target_guest_id);
  v_merged := public._merge_guests(v_source_id, p_target_guest_id);
  return jsonb_build_object('status', 'merged', 'guest_id', v_merged);
end;
$$;

-- ---------- who can call what ----------
revoke execute on function
  public._guest_leaves_bed(), public.save_stay_rooms(uuid, jsonb), public._merge_guest_bed(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.save_stay_rooms(uuid, jsonb) to authenticated;
-- create or replace keeps the grants of the two merges; restated to be explicit.
revoke execute on function public.owner_merge_guests(uuid, uuid, jsonb) from public, anon;
grant execute on function public.owner_merge_guests(uuid, uuid, jsonb) to authenticated;
