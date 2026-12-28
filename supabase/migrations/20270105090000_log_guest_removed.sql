-- ============================================================
-- Union v1 · The activity says when someone removes a guest
--
-- What: a guest deleted by an organiser leaves a line in the activity,
--   "guest_removed", with their name and who did it.
--
-- Why: only adding a guest was logged, so guests could leave the list without
--   the rest of the team seeing it on Today.
--
-- The trigger fires only for a deletion the person made themselves, straight
-- on the table (role `authenticated`). The others run as the owner of the
-- function or of the table, and are not someone removing a guest:
--   * merging two guests deletes the duplicate, whose data lives on;
--   * an assistant's removal and an undo already write their own line;
--   * deleting the wedding takes its activity with it.
-- Guests removed before this migration cannot be listed.
-- ============================================================

alter table public.activity_log
  drop constraint if exists activity_log_action_key_valid;
alter table public.activity_log
  add constraint activity_log_action_key_valid check (
    action_key in (
      'guest_added',
      'guest_removed',
      'rsvp_attending',
      'rsvp_maybe',
      'rsvp_declined',
      'collaborator_invited',
      'collaborator_joined',
      'autonomy_changed',
      'assistant_added',
      'assistant_changed',
      'assistant_removed',
      'assistant_undone',
      'legacy'
    )
  );

create or replace function public.log_guest_removed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guest_name text := trim(old.first_name || ' ' || coalesce(old.last_name, ''));
begin
  begin
    insert into public.activity_log (
      wedding_id, actor_kind, actor_label, action_key, action_data, action_text
    ) values (
      old.wedding_id,
      'person',
      public.current_actor_label(old.wedding_id),
      'guest_removed',
      jsonb_build_object('guest_name', v_guest_name),
      'removed ' || v_guest_name || ' from the guest list'
    );
  exception when others then
    -- Like the other activity triggers: the log never blocks the change.
    null;
  end;
  return null;
end;
$$;

revoke all on function public.log_guest_removed() from public, anon, authenticated;

drop trigger if exists guests_log_removed on public.guests;
create trigger guests_log_removed
  after delete on public.guests
  for each row when (current_user = 'authenticated')
  execute function public.log_guest_removed();
