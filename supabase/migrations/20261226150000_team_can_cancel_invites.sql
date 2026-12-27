-- ============================================================
-- Any co-organiser may cancel an invitation
--
-- Since 20261226140000 the whole team invites, but only the owner could take
-- an invitation back. One sent to a wrong address gives a stranger access to
-- the wedding, so anyone on the team can now cancel it, whoever sent it.
--
-- What changes: a delete policy limited to pending invitations. Removing
-- someone who has joined stays with the owner.
--
-- Additive only: main keeps working with it applied.
-- ============================================================

drop policy if exists "Pending invitations cancellable by the team" on public.wedding_collaborators;
create policy "Pending invitations cancellable by the team"
  on public.wedding_collaborators for delete
  to authenticated
  using (status = 'pending' and (select union_private.can_access_wedding(wedding_id)));
