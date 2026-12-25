-- ============================================================
-- Stays: the couple sleeps somewhere too, and what a bed can hold
--
-- What changes:
--   * couple_stays  where each of the two sleeps: a place, a room, a bed, or
--                   a bed they find themselves. Same columns and same rules as
--                   on guests. No row, or an empty one, means "to house".
--   * When the two partners change places (their names are exchanged, whether
--     by swap_partners or by hand), each keeps their own bed.
--   * stay_beds     a single bed and a cot sleep one person, a double bed or a
--                   sofa bed one or two.
--
-- Why: the couple are not guests (never an invented guest record), so they
-- could not be given a bed and theirs looked free. A wedding planner needs to
-- house them like everyone else.
--
-- Access: the wedding's team. Nothing for signed-out visitors, and no guest
-- function returns any of this.
-- Additive only: main keeps working with it applied.
-- ============================================================

create table public.couple_stays (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  partner smallint not null check (partner in (1, 2)),
  room_block_id uuid,
  stay_room_id uuid,
  stay_bed_id uuid,
  own_lodging boolean not null default false,
  primary key (wedding_id, partner),
  constraint couple_stays_one_lodging_check check (not (own_lodging and room_block_id is not null)),
  -- A foreign key with an empty column checks nothing: these two do.
  constraint couple_stays_room_needs_place check (stay_room_id is null or room_block_id is not null),
  constraint couple_stays_bed_needs_room check (stay_bed_id is null or stay_room_id is not null),
  constraint couple_stays_place_fkey foreign key (room_block_id, wedding_id)
    references public.room_blocks (id, wedding_id) on delete set null (room_block_id),
  constraint couple_stays_room_fkey foreign key (stay_room_id, room_block_id)
    references public.stay_rooms (id, room_block_id) on delete set null (stay_room_id),
  constraint couple_stays_bed_fkey foreign key (stay_bed_id, stay_room_id)
    references public.stay_beds (id, room_id) on delete set null (stay_bed_id)
);
create index couple_stays_place_idx on public.couple_stays (room_block_id);
create index couple_stays_room_idx on public.couple_stays (stay_room_id);
create index couple_stays_bed_idx on public.couple_stays (stay_bed_id);

-- Changing place leaves the room and the bed, as for a guest.
create trigger couple_stays_leave_bed
  before update of room_block_id, stay_room_id on public.couple_stays
  for each row execute function public._guest_leaves_bed();

alter table public.couple_stays enable row level security;
create policy "Couple stays manageable by team members"
  on public.couple_stays for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
grant select, insert, update, delete on public.couple_stays to authenticated;

-- ---------- the partners exchange their places ----------
create function public._couple_stays_follow_names()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_rows public.couple_stays[];
begin
  -- Out, then back in: one row per partner holds throughout.
  select array_agg(c) into v_rows from public.couple_stays c where c.wedding_id = new.id;
  delete from public.couple_stays c where c.wedding_id = new.id;
  insert into public.couple_stays (wedding_id, partner, room_block_id, stay_room_id, stay_bed_id, own_lodging)
  select r.wedding_id, 3 - r.partner, r.room_block_id, r.stay_room_id, r.stay_bed_id, r.own_lodging
    from unnest(v_rows) r;
  return null;
end;
$$;
revoke execute on function public._couple_stays_follow_names() from public, anon, authenticated;
create trigger weddings_couple_stays_follow_names
  after update of partner_one, partner_two on public.weddings
  for each row
  when (new.partner_one is not distinct from old.partner_two
    and new.partner_two is not distinct from old.partner_one
    and new.partner_one is distinct from old.partner_one)
  execute function public._couple_stays_follow_names();

-- ---------- what a bed can hold ----------
update public.stay_beds set sleeps = 1 where kind in ('single', 'cot') and sleeps > 1;
update public.stay_beds set sleeps = 2 where kind in ('double', 'sofa_bed') and sleeps > 2;
alter table public.stay_beds
  add constraint stay_beds_kind_sleeps_check check (
    case when kind in ('single', 'cot') then sleeps = 1
         when kind in ('double', 'sofa_bed') then sleeps <= 2
         else true end
  );
