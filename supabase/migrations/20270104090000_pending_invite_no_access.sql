-- A pending invitation to co-organise no longer opens the wedding (issue #150).
--
-- What changes: can_access_wedding, which every team policy and organiser
-- function goes through, now accepts a co-organiser only once their invitation
-- is accepted (status 'active') and only for the account that accepted it.
--
-- Why: it also accepted 'pending' rows, and matched them by the email in the
-- session. Anyone whose address was invited could read and change the wedding
-- before accepting, so asking them to say yes or no (issue #263) would have
-- been decorative. Matching by email also let another account that later takes
-- a co-organiser's old address in.
--
-- What does not change: the owner and co-organisers who joined keep their
-- access (accepting always records the account), an invited person can still
-- read their own invitation (its own policy on wedding_collaborators), and
-- accept_pending_invites still runs when they sign in, before the app reads
-- the weddings.

create or replace function union_private.can_access_wedding(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1
      from public.weddings w
      where w.id = p_wedding_id
        and w.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.wedding_collaborators c
      where c.wedding_id = p_wedding_id
        and c.status = 'active'
        and c.user_id = auth.uid()
    )
  );
$$;

revoke all on function union_private.can_access_wedding(uuid) from public, anon;
grant execute on function union_private.can_access_wedding(uuid) to authenticated;
