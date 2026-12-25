-- ============================================================
-- Merging two guests keeps what only the removed record held
--
-- What changes: _merge_guests, used by owner_merge_guests and
-- rsvp_merge_into, now also carries over
--   * form answers (form_responses). On a form both records answered, the
--     kept guest's answers win. Answers to the RSVP form follow the reply:
--     they stay behind when the kept guest gave a different one;
--   * group memberships (guest_group_members), added up;
--   * the chair and its lock (guests.seat_index, seat_locked), when the kept
--     guest has no table, or is at the same table without a chair;
--   * seating wishes (seating_wishes). On the same pair the kept guest's
--     wins. A 'split' moves only with the partner it is about.
-- It also moves seating_plans.revision on, so a plan open in another window
-- reloads instead of saving the removed guest's wishes back.
--
-- Why: these rows hang from the guest with "on delete cascade", so deleting
-- the extra record at the end of a merge deleted them without a word: a
-- guest's shuttle answer, or a "keep apart" the couple relied on.
--
-- Data lost in past merges is not recoverable from here.
-- Same signature, no table changes: main keeps working with it applied.
-- ============================================================

-- The same function as in 20261225090000, plus the points above.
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
  v_takes_chair boolean;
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

  v_takes_chair := v_source.seat_index is not null
    and (v_target.seating_table_id is null
         or (v_target.seating_table_id = v_source.seating_table_id and v_target.seat_index is null));
  -- One guest per chair: the source stands up before the target sits down.
  if v_takes_chair then
    update public.guests set seat_index = null, seat_locked = false where id = v_source.id;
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
    -- Where they sleep is one fact in two columns: taken from the source
    -- only when the kept guest says neither.
    room_block_id     = case when own_lodging then null
                             else coalesce(room_block_id, v_source.room_block_id) end,
    own_lodging       = own_lodging or (room_block_id is null and v_source.own_lodging),
    seating_table_id  = coalesce(seating_table_id,  v_source.seating_table_id),
    seat_index        = case when v_takes_chair then v_source.seat_index  else seat_index  end,
    seat_locked       = case when v_takes_chair then v_source.seat_locked else seat_locked end
  where id = v_target.id;

  -- Before the replies move: RSVP answers belong to the reply they came with.
  update public.form_responses fr set guest_id = v_target.id
   where fr.guest_id = v_source.id
     and not exists (
       select 1 from public.form_responses x
        where x.form_id = fr.form_id and x.guest_id = v_target.id
     )
     and not exists (
       select 1
         from public.forms f
         join public.rsvps kept on kept.guest_id = v_target.id
         left join public.rsvps dropped on dropped.guest_id = v_source.id
        where f.id = fr.form_id and f.kind = 'rsvp'
          and kept.status is distinct from dropped.status
     );

  insert into public.guest_group_members (guest_id, group_id)
  select v_target.id, m.group_id from public.guest_group_members m where m.guest_id = v_source.id
  on conflict do nothing;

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

  -- After the partners: a 'split' only makes sense with one's partner.
  insert into public.seating_wishes (wedding_id, guest_a, guest_b, kind, created_at)
  select s.wedding_id, least(v_target.id, s.other), greatest(v_target.id, s.other), s.kind, s.created_at
    from (
      select w.wedding_id, w.kind, w.created_at,
             case when w.guest_a = v_source.id then w.guest_b else w.guest_a end as other
        from public.seating_wishes w
       where v_source.id in (w.guest_a, w.guest_b)
    ) s
   where s.other <> v_target.id
     and (s.kind <> 'split' or exists (
       select 1 from public.guest_relationships gr
        where gr.kind = 'partner_of' and gr.from_guest = v_target.id and gr.to_guest = s.other
     ))
  on conflict do nothing;

  update public.seating_plans set revision = revision + 1, updated_at = now()
   where wedding_id = v_target.wedding_id;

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
