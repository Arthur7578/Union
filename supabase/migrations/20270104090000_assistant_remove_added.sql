-- ============================================================
-- Union v1 · An assistant can take back what it added
--
-- What: an organiser's assistant can remove tasks, guests, budget lines and
-- timeline moments that this same organiser added through an assistant. It
-- still cannot delete anything typed in Union or added by someone else.
--
-- Why: trying the assistant left entries it could not clean up, and one
-- marked a test task as done, probably for want of a way to remove it.
--
--   * union_private.assistant_additions remembers what was added through an
--     assistant, and for whom. Written by the same trigger as the activity,
--     so an assistant can neither skip it nor claim a row it did not add.
--     What was added before this migration is not in it: it is removed in
--     Union.
--   * assistant_remove_added() removes, all or none. It refuses what others
--     have built on since: a guest with a reply, a line with an offer or a
--     payment, a moment guests see.
--   * DELETE stays closed to assistants in api_gate.check_request().
-- ============================================================

create table if not exists union_private.assistant_additions (
  row_id uuid primary key,
  kind text not null check (kind in ('task', 'guest', 'budget_line', 'moment')),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
create index if not exists assistant_additions_wedding_idx on union_private.assistant_additions (wedding_id);
create index if not exists assistant_additions_user_idx on union_private.assistant_additions (user_id);
alter table union_private.assistant_additions enable row level security;
-- No policy on purpose: only the functions below read or write it.
revoke all on union_private.assistant_additions from public, anon, authenticated;

comment on table union_private.assistant_additions is
  'What an organiser added through an assistant, so that their assistant may remove it again (assistant_remove_added).';

-- ---------- remember what is added ----------
-- As in 20270103090000, plus the note in assistant_additions.
create or replace function union_private.log_assistant_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_wedding uuid := (to_jsonb(new) ->> 'wedding_id')::uuid;
  v_kind text := tg_argv[0];
  v_name text;
  v_via text;
begin
  if api_gate.assistant_client_id() is null then
    return null;
  end if;
  if tg_op = 'UPDATE' and new is not distinct from old then
    return null;
  end if;

  begin
    case v_kind
      when 'task' then
        v_name := v_row ->> 'title';
      when 'guest' then
        v_name := trim(concat_ws(' ', v_row ->> 'first_name', v_row ->> 'last_name'));
      when 'budget_line' then
        v_name := v_row ->> 'name';
      when 'moment' then
        -- The couple's language, else any other the title is written in.
        select coalesce(
          case when jsonb_typeof(v_row -> 'title') = 'string' then v_row ->> 'title' end,
          v_row -> 'title' ->> (select w.default_locale from public.weddings w where w.id = v_wedding),
          (select t.value #>> '{}' from jsonb_each(case when jsonb_typeof(v_row -> 'title') = 'object' then v_row -> 'title' else '{}'::jsonb end) t
           where jsonb_typeof(t.value) = 'string' limit 1)
        ) into v_name;
      when 'reply' then
        select g.wedding_id, trim(concat_ws(' ', g.first_name, g.last_name)) into v_wedding, v_name
        from public.guests g where g.id = (v_row ->> 'guest_id')::uuid;
    end case;

    if tg_op = 'INSERT' and v_kind <> 'reply' then
      insert into union_private.assistant_additions (row_id, kind, wedding_id, user_id)
      values ((v_row ->> 'id')::uuid, v_kind, v_wedding, auth.uid());
    end if;

    v_via := union_private.assistant_name();
    insert into public.activity_log (
      wedding_id, actor_kind, actor_label, action_key, action_data, action_text
    ) values (
      v_wedding,
      'person',
      public.current_actor_label(v_wedding),
      case when tg_op = 'INSERT' and v_kind <> 'reply' then 'assistant_added' else 'assistant_changed' end,
      jsonb_build_object('kind', v_kind, 'name', left(v_name, 200), 'via', v_via),
      case when tg_op = 'INSERT' and v_kind <> 'reply' then 'added ' else 'changed ' end || left(v_name, 200) || ' with ' || v_via
    );
  exception when others then
    -- Like the other activity triggers: the log never blocks the change.
    null;
  end;
  return null;
end;
$$;

-- ---------- one more request let through ----------
-- As in 20270103090000, plus rpc/assistant_remove_added.
create or replace function api_gate.check_request()
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_method text;
  v_path text;
begin
  if api_gate.assistant_client_id() is null then
    return;
  end if;

  v_method := upper(coalesce(current_setting('request.method', true), ''));
  v_path := trim(both '/' from coalesce(current_setting('request.path', true), ''));

  if v_method in ('GET', 'HEAD') and v_path in (
    'guests', 'rsvps', 'guest_groups', 'guest_group_members', 'forms', 'form_responses',
    'tasks', 'guest_page_moments',
    'budget_lines', 'budget_suppliers', 'budget_quotes', 'budget_quote_lines', 'budget_categories',
    'budget_line_moments', 'budget_targets', 'budget_supplier_contacts', 'budget_payments'
  ) then
    return;
  end if;

  if v_method = 'POST' and v_path in (
    'rpc/assistant_weddings', 'rpc/assistant_remove_added',
    'guests', 'rsvps', 'guest_groups', 'guest_group_members', 'tasks', 'guest_page_moments', 'budget_lines'
  ) then
    return;
  end if;

  if v_method = 'PATCH' and v_path in (
    'guests', 'rsvps', 'tasks', 'guest_page_moments', 'budget_lines'
  ) then
    return;
  end if;

  raise exception 'An assistant cannot do this: open Union to do it yourself'
    using errcode = '42501';
end;
$$;

-- ---------- the trace ----------
alter table public.activity_log
  drop constraint if exists activity_log_action_key_valid;
alter table public.activity_log
  add constraint activity_log_action_key_valid check (
    action_key in (
      'guest_added',
      'rsvp_attending',
      'rsvp_maybe',
      'rsvp_declined',
      'collaborator_invited',
      'collaborator_joined',
      'autonomy_changed',
      'assistant_added',
      'assistant_changed',
      'assistant_removed',
      'legacy'
    )
  );

-- ---------- taking it back ----------
-- One row per id asked for: what it is, and why it cannot go (null: it can).
-- With p_remove, they are removed if none is refused; otherwise nothing is.
create or replace function public.assistant_remove_added(p_wedding_id uuid, p_kind text, p_ids uuid[], p_remove boolean default false)
returns table (id uuid, details jsonb, refused text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_ids uuid[];
  v_row jsonb;
  v_name text;
  v_result jsonb := '[]'::jsonb;
  v_refused text;
  v_id uuid;
  v_ok boolean := true;
begin
  if api_gate.assistant_client_id() is null or auth.uid() is null or not coalesce(union_private.can_access_wedding(p_wedding_id), false) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('task', 'guest', 'budget_line', 'moment') then
    raise exception 'Unknown kind' using errcode = '22023';
  end if;
  select array_agg(distinct i order by i) into v_ids from unnest(p_ids) i where i is not null;
  if coalesce(cardinality(v_ids), 0) not between 1 and 50 then
    raise exception 'Give 1 to 50 ids' using errcode = '22023';
  end if;

  foreach v_id in array v_ids loop
    v_row := null;
    v_refused := null;
    -- Locked, so a reply or an offer cannot slip in before the removal.
    if exists (
      select 1 from union_private.assistant_additions a
      where a.row_id = v_id and a.kind = p_kind and a.wedding_id = p_wedding_id and a.user_id = auth.uid()
    ) then
      case p_kind
        when 'task' then
          select jsonb_build_object('name', t.title, 'status', t.status, 'due_on', t.due_on, 'owner_name', t.owner_name, 'priority', t.priority, 'category', t.category, 'note', t.note)
            into v_row from public.tasks t where t.id = v_id and t.wedding_id = p_wedding_id for update;
        when 'guest' then
          -- Never the guest's private link.
          select jsonb_build_object('name', trim(concat_ws(' ', g.first_name, g.last_name)), 'email', g.email, 'phone', g.phone, 'age_years', g.age_years, 'group', g.guest_group, 'notes', g.notes)
            into v_row from public.guests g where g.id = v_id and g.wedding_id = p_wedding_id for update;
          if exists (select 1 from public.rsvps r where r.guest_id = v_id and r.status <> 'pending')
             or exists (select 1 from public.form_responses f where f.guest_id = v_id) then
            v_refused := 'replied';
          end if;
        when 'budget_line' then
          select jsonb_build_object('name', l.name, 'category', l.category, 'quantity', l.quantity, 'planned_amount', l.planned_amount, 'handled_by', l.handled_by)
            into v_row from public.budget_lines l where l.id = v_id and l.wedding_id = p_wedding_id for update;
          if exists (select 1 from public.budget_quote_lines q where q.line_id = v_id)
             or exists (select 1 from public.budget_payments p where p.line_id = v_id) then
            v_refused := 'has_offer_or_payment';
          end if;
        when 'moment' then
          select jsonb_build_object('name', m.title, 'day', m.day, 'starts_at', m.starts_at, 'day_part', m.day_part, 'place', m.place, 'team_note', m.team_note, 'responsible', m.responsible),
                 case when m.visibility = 'guests' then 'seen_by_guests' end
            into v_row, v_refused from public.guest_page_moments m where m.id = v_id and m.wedding_id = p_wedding_id for update;
      end case;
    end if;
    if v_row is null then
      v_refused := 'not_added';
    end if;
    v_ok := v_ok and v_refused is null;
    v_result := v_result || jsonb_build_object('id', v_id, 'details', jsonb_strip_nulls(v_row), 'refused', v_refused);
  end loop;

  if p_remove and v_ok then
    case p_kind
      when 'task' then delete from public.tasks t where t.id = any (v_ids);
      when 'guest' then delete from public.guests g where g.id = any (v_ids);
      when 'budget_line' then delete from public.budget_lines l where l.id = any (v_ids);
      when 'moment' then delete from public.guest_page_moments m where m.id = any (v_ids);
    end case;
    delete from union_private.assistant_additions a where a.row_id = any (v_ids);
    for v_row in select e -> 'details' from jsonb_array_elements(v_result) e loop
      v_name := case when jsonb_typeof(v_row -> 'name') = 'object' then
          coalesce(v_row -> 'name' ->> (select w.default_locale from public.weddings w where w.id = p_wedding_id),
                   (select t.value from jsonb_each_text(v_row -> 'name') t limit 1))
        else v_row ->> 'name' end;
      insert into public.activity_log (wedding_id, actor_kind, actor_label, action_key, action_data, action_text)
      values (p_wedding_id, 'person', public.current_actor_label(p_wedding_id), 'assistant_removed',
              jsonb_build_object('kind', p_kind, 'name', left(v_name, 200), 'via', union_private.assistant_name()),
              'removed ' || left(coalesce(v_name, ''), 200) || ' with ' || union_private.assistant_name());
    end loop;
  end if;

  return query
    select (e ->> 'id')::uuid, nullif(e -> 'details', 'null'::jsonb), e ->> 'refused' from jsonb_array_elements(v_result) e;
end;
$$;

comment on function public.assistant_remove_added(uuid, text, uuid[], boolean) is
  'For an organiser''s assistant only: removes what this organiser added through an assistant, unless others have built on it since.';

revoke execute on function public.assistant_remove_added(uuid, text, uuid[], boolean) from public, anon;
grant execute on function public.assistant_remove_added(uuid, text, uuid[], boolean) to authenticated;
