-- ============================================================
-- Any co-organiser may invite someone to the team
--
-- A wedding planner may run the wedding without the couple, and had no way to
-- bring them in: only the owner could invite. An invitation gives access to
-- the whole wedding, so each one is named in the activity feed
-- (log_collaborator_invited), and removing someone stays with the owner.
--
-- What changes:
--   * wedding_collaborators     the team may add a pending invitation (never
--                               someone already joined) and read its rows,
--                               which list_collaborators already shows them.
--   * invitation_recipient_exists()  answers anyone on the team, still only
--                               about an address with a pending invitation on
--                               their own wedding.
--
-- Additive only: main keeps working with it applied.
-- ============================================================

drop policy if exists "Collaborators readable by the team" on public.wedding_collaborators;
create policy "Collaborators readable by the team"
  on public.wedding_collaborators for select
  to authenticated
  using ((select union_private.can_access_wedding(wedding_id)));

drop policy if exists "Invitations addable by the team" on public.wedding_collaborators;
create policy "Invitations addable by the team"
  on public.wedding_collaborators for insert
  to authenticated
  with check (
    status = 'pending' and user_id is null and joined_at is null
    and (select union_private.can_access_wedding(wedding_id))
  );

create or replace function public.invitation_recipient_exists(
  p_wedding_id uuid,
  p_email text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1
      from auth.users u
      where lower(u.email) = lower(trim(p_email))
    )
    and union_private.can_access_wedding(p_wedding_id)
    and exists (
      select 1
      from public.wedding_collaborators c
      where c.wedding_id = p_wedding_id
        and c.status = 'pending'
        and lower(c.email) = lower(trim(p_email))
    );
$$;
revoke execute on function public.invitation_recipient_exists(uuid, text) from public, anon;
grant execute on function public.invitation_recipient_exists(uuid, text) to authenticated;
