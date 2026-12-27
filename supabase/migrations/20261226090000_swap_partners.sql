-- ============================================================
-- The couple chooses whose first name comes first
--
-- Every screen, invitation and message shows partner_one, then partner_two.
-- Changing the order by retyping the names would leave behind what is
-- attached to each partner: a guest's family tie (guests.couple_tie_to) and
-- the partner's own chair (couple_seats.partner) would pass to the other one.
--
-- What changes:
--   * weddings.owner_partner    which of the two owns the account (1 or 2).
--                               Until now "the owner" was read as partner_one
--                               when their profile has no name (greeting,
--                               team, invitation email, activity feed).
--   * current_actor_label()     names the owner through owner_partner.
--   * swap_partners()           exchanges the two partners, with their ties,
--                               their chairs and owner_partner, in one
--                               transaction. The revision of the seating plan
--                               goes up, so a plan open elsewhere reloads
--                               instead of writing the old order back.
--
-- Who can call it: the wedding's team, with their own rights (row level
-- security decides, as for a direct write). Signed-out visitors cannot.
--
-- Additive only: main keeps working with it applied.
-- ============================================================

alter table public.weddings
  add column if not exists owner_partner smallint not null default 1;
alter table public.weddings
  add constraint weddings_owner_partner_check check (owner_partner in (1, 2));

create or replace function public.current_actor_label(p_wedding_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select full_name from public.profiles where id = auth.uid()),
    (select case w.owner_partner when 2 then w.partner_two else w.partner_one end
       from public.weddings w where w.id = p_wedding_id),
    'Someone'
  );
$$;

create or replace function public.swap_partners(p_wedding_id uuid)
returns table (partner_one text, partner_two text, owner_partner smallint)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_seats jsonb;
begin
  if not union_private.can_access_wedding(p_wedding_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  -- First, so that two swaps, or a swap and a save of the plan, queue up.
  update public.weddings w
     set partner_one = w.partner_two,
         partner_two = w.partner_one,
         owner_partner = 3 - w.owner_partner
   where w.id = p_wedding_id;
  update public.seating_plans p
     set revision = p.revision + 1, updated_at = now()
   where p.wedding_id = p_wedding_id;

  update public.guests g
     set couple_tie_to = case g.couple_tie_to when 'one' then 'two' else 'one' end
   where g.wedding_id = p_wedding_id and g.couple_tie_to in ('one', 'two');

  -- Both stand up before sitting down again: each keeps their own chair, and
  -- the keys (one row per partner, one person per chair) hold throughout.
  select jsonb_agg(to_jsonb(c)) into v_seats
    from public.couple_seats c where c.wedding_id = p_wedding_id;
  delete from public.couple_seats c where c.wedding_id = p_wedding_id;
  insert into public.couple_seats (wedding_id, partner, seating_table_id, seat_index, seat_locked)
  select p_wedding_id, 3 - s.partner, s.seating_table_id, s.seat_index, s.seat_locked
    from jsonb_to_recordset(coalesce(v_seats, '[]')) as s(
      partner smallint, seating_table_id uuid, seat_index smallint, seat_locked boolean);

  return query
    select w.partner_one, w.partner_two, w.owner_partner
      from public.weddings w where w.id = p_wedding_id;
end;
$$;

revoke execute on function public.swap_partners(uuid) from public, anon;
grant execute on function public.swap_partners(uuid) to authenticated;
