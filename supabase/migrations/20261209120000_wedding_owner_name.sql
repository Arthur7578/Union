-- Union v1 · The owner's name on the Team page, for a co-organiser
--
-- Plan together (/plan/team) shows the owner first. The owner sees their own
-- profile name, but a co-organiser could not: profiles' RLS only exposes your
-- own row, so the page fell back to the wedding's partner_one, which is not
-- necessarily the person who owns the account.
--
--   * get_wedding_owner_name(p_wedding_id) — the owner's profiles.full_name,
--     for the owner and the wedding's co-organisers, pending or active (the same
--     check as list_collaborators, union_private.can_access_wedding). Null
--     when the caller has no access or the owner has no name.
--
-- Purely additive: nothing main still uses is dropped or renamed.

create or replace function public.get_wedding_owner_name(p_wedding_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(p.full_name), '')
  from public.weddings w
  join public.profiles p on p.id = w.owner_id
  where w.id = p_wedding_id
    and union_private.can_access_wedding(p_wedding_id);
$$;

revoke execute on function public.get_wedding_owner_name(uuid) from public, anon;
grant execute on function public.get_wedding_owner_name(uuid) to authenticated;
