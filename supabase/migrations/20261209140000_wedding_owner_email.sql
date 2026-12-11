-- Union v1 · The owner's email on the Team page, for a co-organiser
--
-- Plan together (/plan/team) now shows each organiser's email under their
-- name. Co-organisers' emails come with list_collaborators; the owner's lives
-- only in auth.users, which a co-organiser cannot read.
--
--   * get_wedding_owner(p_wedding_id) — one row: the owner's profile name
--     (null when blank) and their account email, for the owner and the
--     wedding's co-organisers, pending or active (union_private.
--     can_access_wedding, the same check as list_collaborators). No row when
--     the caller has no access.
--   * get_wedding_owner_name is dropped: get_wedding_owner replaces it. It
--     came in with 20261209120000 on the same branch and main never called it,
--     so production's code does not lose anything it uses.

create or replace function public.get_wedding_owner(p_wedding_id uuid)
returns table (full_name text, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(p.full_name), ''), u.email::text
  from public.weddings w
  join auth.users u on u.id = w.owner_id
  left join public.profiles p on p.id = w.owner_id
  where w.id = p_wedding_id
    and union_private.can_access_wedding(p_wedding_id);
$$;

revoke execute on function public.get_wedding_owner(uuid) from public, anon;
grant execute on function public.get_wedding_owner(uuid) to authenticated;

drop function if exists public.get_wedding_owner_name(uuid);
