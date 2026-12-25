-- ============================================================
-- Suggested tasks: what the couple answered
--
-- What changes:
--   * task_idea_answers   one row per suggestion the couple answered:
--                         "added" (it became a task) or "dismissed" (they do
--                         not need it). `idea` is the suggestion's code in
--                         packages/shared/src/taskIdeas.ts.
--
-- Why: a suggestion turned down must not come back, on any device or for the
-- other partner. One that was added must not either, even once its task has
-- been renamed or deleted.
--
-- Access: the wedding's team, like the tasks. Nothing for signed-out visitors.
-- ============================================================

create table public.task_idea_answers (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  idea text not null check (idea ~ '^[a-z][a-z_]{1,39}$'),
  answer text not null check (answer in ('added', 'dismissed')),
  created_at timestamptz not null default now(),
  primary key (wedding_id, idea)
);

alter table public.task_idea_answers enable row level security;

create policy "Task idea answers manageable by team members"
  on public.task_idea_answers for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

grant select, insert, update, delete on public.task_idea_answers to authenticated;
