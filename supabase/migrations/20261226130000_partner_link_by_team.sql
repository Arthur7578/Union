-- ============================================================
-- Any co-organiser may say which account is the partner's
--
-- 20261226120000 kept this to the owner. A wedding planner may run the
-- wedding without the couple, so anyone on the team can now set, change or
-- undo the link. It gives no right: the account linked is already on the team.
--
-- What changes: guard_wedding_partner() no longer asks who is acting. Row-level
-- security on weddings already keeps the update to the owner and active
-- co-organisers. The guard still refuses someone who is not on this wedding's
-- team. Inviting and removing co-organisers stays with the owner.
-- ============================================================

create or replace function public.guard_wedding_partner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.partner_collaborator_id is not distinct from old.partner_collaborator_id then
    return new;
  end if;
  if new.partner_collaborator_id is not null and not exists (
    select 1 from public.wedding_collaborators c
     where c.id = new.partner_collaborator_id and c.wedding_id = new.id
  ) then
    raise exception 'not a co-organiser of this wedding' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_wedding_partner() from public, anon, authenticated;
