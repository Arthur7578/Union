-- ============================================================
-- Big steps of the timeline, and the actions that serve them (#187)
--
-- What changes:
--   * guest_page_moments.is_step  whether a moment is a big step (ceremony,
--                                 dinner, setup). Null follows the app's
--                                 default: what guests see is a step, the
--                                 rest is not. The couple can say otherwise.
--   * moment_steps                which steps an action serves. One action can
--                                 serve several: the caterer's arrival serves
--                                 the cocktail and the dinner.
--   * moment_steps.to_review      set by a trigger when the step's time
--                                 changes, wherever it is edited (the
--                                 timeline, the programme editor); cleared
--                                 when the action itself is moved, or when an
--                                 organiser says it still fits.
--
-- Why: the timeline reads hour by hour, and nothing said what must go right
-- for the ceremony. Nothing is moved automatically, only flagged.
--
-- Access: the wedding's team. Nothing for signed-out visitors, and no guest
-- function reads any of it.
-- ============================================================

alter table public.guest_page_moments
  add column is_step boolean;

-- The budget's link to moments (20261227100000) needs the same key. Its
-- branch may reach a database before or after this one: add it once.
do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.guest_page_moments'::regclass and conname = 'guest_page_moments_id_wedding_key'
  ) then
    alter table public.guest_page_moments
      add constraint guest_page_moments_id_wedding_key unique (id, wedding_id);
  end if;
end
$migration$;

comment on column public.guest_page_moments.is_step is
  'A big step of the event. Null: the default, true for a moment guests see. Never sent to a guest.';

create table public.moment_steps (
  moment_id uuid not null,
  step_id uuid not null,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  to_review boolean not null default false,
  primary key (moment_id, step_id),
  constraint moment_steps_not_itself check (moment_id <> step_id),
  -- Both sides carry the wedding: a link cannot reach into another one.
  foreign key (moment_id, wedding_id) references public.guest_page_moments (id, wedding_id) on delete cascade,
  foreign key (step_id, wedding_id) references public.guest_page_moments (id, wedding_id) on delete cascade
);
create index moment_steps_step_idx on public.moment_steps (step_id);
create index moment_steps_wedding_idx on public.moment_steps (wedding_id);

comment on table public.moment_steps is
  'Which big steps an action of the timeline serves. For the organisers only.';

alter table public.moment_steps enable row level security;
create policy "Moment steps manageable by team members"
  on public.moment_steps for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));
revoke all on public.moment_steps from anon;
grant select, insert, update, delete on public.moment_steps to authenticated;

-- ---------- a time that changes ----------
-- Runs with the rights of whoever makes the change. The app's timeChanged
-- (packages/shared/src/timeline.ts) follows the same rule: a first end given
-- to a step moves nothing.
create function public._moment_time_changed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.moment_steps set to_review = true where step_id = new.id and not to_review;
  if (new.day, new.starts_at, new.day_part) is distinct from (old.day, old.starts_at, old.day_part) then
    update public.moment_steps set to_review = false where moment_id = new.id and to_review;
  end if;
  return null;
end;
$$;
revoke execute on function public._moment_time_changed() from public, anon;

create trigger guest_page_moments_time_changed
  after update on public.guest_page_moments
  for each row
  when (
    (new.day, new.starts_at, new.day_part) is distinct from (old.day, old.starts_at, old.day_part)
    or (old.duration_minutes is not null and new.duration_minutes is distinct from old.duration_minutes)
  )
  execute function public._moment_time_changed();
