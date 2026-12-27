-- ============================================================
-- Tasks: what the couple and their helpers have to do
--
-- What changes:
--   * tasks   one thing to do, or one point to check. Only the title is
--             required: a point to check is a task typed as one line.
--             - due_on      a day, never an hour. Null means "no date".
--             - owner_name  who does it, as typed. A name and not an account:
--                           a parent or a friend who helps has none.
--             - status      to do, in progress, waiting (on someone else), done.
--             - priority    high, normal, low.
--
-- Why: Plan > Coming up ran on sample data. Items Union works out from the
-- guests (who has not replied, who has no seat) stay computed: they are not
-- copied here.
--
-- Access: the wedding's team, like the budget. Nothing for signed-out visitors.
-- ============================================================

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  due_on date,
  owner_name text check (char_length(btrim(owner_name)) between 1 and 60),
  status text not null default 'todo' check (status in ('todo', 'doing', 'waiting', 'done')),
  priority text not null default 'normal' check (priority in ('high', 'normal', 'low')),
  category text check (char_length(btrim(category)) between 1 and 60),
  note text check (char_length(btrim(note)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index tasks_wedding_idx on public.tasks (wedding_id);

alter table public.tasks enable row level security;

create policy "Tasks manageable by team members"
  on public.tasks for all to authenticated
  using ((select union_private.can_access_wedding(wedding_id)))
  with check ((select union_private.can_access_wedding(wedding_id)));

grant select, insert, update, delete on public.tasks to authenticated;
