-- ============================================================
-- Which account is the partner's
--
-- The owner may invite their partner early, late or never, and may invite
-- other co-organisers too. Nothing said which of them, if any, is the partner,
-- so every co-organiser without a profile name was named after the owner.
--
-- What changes:
--   * weddings.partner_collaborator_id   the co-organiser who is the owner's
--                               partner, invited or joined. Null: not
--                               invited, or not said. One per wedding, by
--                               construction. Removing the co-organiser
--                               empties it; the partner's name, guests' ties
--                               and chair do not depend on it.
--   * guard_wedding_partner()   only the owner says who their partner is, and
--                               only among this wedding's co-organisers (any
--                               team member may update the wedding's row).
--   * current_actor_label()     the activity feed names the partner by their
--                               first name, another co-organiser by their
--                               email, when their profile has no name.
--
-- The link gives no right beyond a co-organiser's.
--
-- Additive only: main keeps working with it applied.
-- ============================================================

alter table public.weddings
  add column if not exists partner_collaborator_id uuid
    references public.wedding_collaborators (id) on delete set null;
create index if not exists weddings_partner_collaborator_idx
  on public.weddings (partner_collaborator_id) where partner_collaborator_id is not null;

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
  -- No user: the service key, or a co-organiser's row removed by the system.
  if auth.uid() is not null and auth.uid() <> new.owner_id then
    raise exception 'only the owner can link their partner' using errcode = '42501';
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

create trigger weddings_guard_partner_insert
  before insert on public.weddings
  for each row when (new.partner_collaborator_id is not null)
  execute function public.guard_wedding_partner();
create trigger weddings_guard_partner_update
  before update of partner_collaborator_id on public.weddings
  for each row execute function public.guard_wedding_partner();

create or replace function public.current_actor_label(p_wedding_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select full_name from public.profiles where id = auth.uid()),
    -- A co-organiser: the partner's first name, or their own email.
    (select coalesce(
              case when c.id = w.partner_collaborator_id
                   then nullif(btrim(case w.owner_partner when 2 then w.partner_one else w.partner_two end), '') end,
              c.email)
       from public.weddings w
       join public.wedding_collaborators c on c.wedding_id = w.id and c.user_id = auth.uid()
      where w.id = p_wedding_id and w.owner_id <> auth.uid()
      limit 1),
    (select case w.owner_partner when 2 then w.partner_two else w.partner_one end
       from public.weddings w where w.id = p_wedding_id),
    'Someone'
  );
$$;
