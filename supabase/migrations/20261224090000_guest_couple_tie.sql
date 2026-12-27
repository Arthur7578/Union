-- ============================================================
-- Guests: their family tie to the couple (#205)
--
-- What changes: guests.couple_tie (parent, sibling, grandparent, child,
-- family) and guests.couple_tie_to (whose: partner one, partner two, or
-- both). Set together or not at all. _merge_guests carries them over.
--
-- Why: the couple are not guests, so guest_relationships cannot hold "mother
-- of the bride". The only place left was guests.role, which says something
-- else: what someone does at the wedding (witness, ring bearer...). A sister
-- can also be a witness: two facts, two fields.
--
-- Existing roles are left as typed. Access is unchanged: the policies of
-- guests cover the new columns, and no guest function returns them.
-- Additive only: main keeps working with it applied.
-- ============================================================

alter table public.guests
  add column if not exists couple_tie text,
  add column if not exists couple_tie_to text;

alter table public.guests
  add constraint guests_couple_tie_check
    check (couple_tie in ('parent', 'sibling', 'grandparent', 'child', 'family')),
  add constraint guests_couple_tie_to_check
    check (couple_tie_to in ('one', 'two', 'both')),
  add constraint guests_couple_tie_whole_check
    check ((couple_tie is null) = (couple_tie_to is null));

-- The same function as in 20261211120000, plus the two columns. They are
-- always set together, so filling each blank keeps the pair whole.
create or replace function public._merge_guests(
  p_source_id uuid,
  p_target_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source  public.guests%rowtype;
  v_target  public.guests%rowtype;
begin
  select * into v_source from public.guests where id = p_source_id;
  select * into v_target from public.guests where id = p_target_id;

  if v_source.id is null or v_target.id is null then
    raise exception 'Unknown source or target guest';
  end if;
  if v_source.wedding_id <> v_target.wedding_id then
    raise exception 'Guests belong to different weddings';
  end if;
  if v_source.id = v_target.id then
    raise exception 'Cannot merge a guest into itself';
  end if;

  update public.guests set
    email             = coalesce(email,             v_source.email),
    phone             = coalesce(phone,             v_source.phone),
    last_name         = coalesce(last_name,         v_source.last_name),
    age_years         = coalesce(age_years,         v_source.age_years),
    profile_id        = coalesce(profile_id,        v_source.profile_id),
    added_by_guest_id = coalesce(added_by_guest_id, v_source.added_by_guest_id),
    role              = coalesce(role,              v_source.role),
    couple_tie        = coalesce(couple_tie,        v_source.couple_tie),
    couple_tie_to     = coalesce(couple_tie_to,     v_source.couple_tie_to),
    notes             = coalesce(notes,             v_source.notes),
    guest_group       = coalesce(guest_group,       v_source.guest_group),
    room_block_id     = coalesce(room_block_id,     v_source.room_block_id),
    seating_table_id  = coalesce(seating_table_id,  v_source.seating_table_id)
  where id = v_target.id;

  update public.rsvps set guest_id = v_target.id
  where guest_id = v_source.id
    and not exists (select 1 from public.rsvps where guest_id = v_target.id);

  -- One partner per guest: the target's partner wins (see header).
  if exists (
    select 1 from public.guest_relationships
     where from_guest = v_target.id and kind = 'partner_of'
  ) then
    delete from public.guest_relationships gr
     where gr.kind = 'partner_of'
       and (   (gr.from_guest = v_source.id and gr.to_guest   <> v_target.id)
            or (gr.to_guest   = v_source.id and gr.from_guest <> v_target.id));
  end if;

  update public.guest_relationships gr
     set from_guest = v_target.id
   where gr.from_guest = v_source.id
     and gr.to_guest <> v_target.id
     and not exists (
       select 1 from public.guest_relationships x
        where x.from_guest = v_target.id
          and x.to_guest   = gr.to_guest
          and x.kind       = gr.kind
     );

  update public.guest_relationships gr
     set to_guest = v_target.id
   where gr.to_guest = v_source.id
     and gr.from_guest <> v_target.id
     and not exists (
       select 1 from public.guest_relationships x
        where x.from_guest = gr.from_guest
          and x.to_guest   = v_target.id
          and x.kind       = gr.kind
     );

  update public.guests set added_by_guest_id = v_target.id
   where added_by_guest_id = v_source.id;

  update public.guests set invite_token = gen_random_uuid() where id = v_source.id;
  update public.guests set invite_token = v_source.invite_token where id = v_target.id;

  delete from public.guests where id = v_source.id;

  return v_target.id;
end;
$$;

-- Internal helper, called only by owner_merge_guests and rsvp_merge_into
-- (both security definer). CREATE OR REPLACE keeps the grants from 0012;
-- restated here so no client role can call it directly.
revoke all on function public._merge_guests(uuid, uuid) from public, anon, authenticated;
