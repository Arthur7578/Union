-- ============================================================
-- Union v1 · An organiser's own assistant (Claude, ChatGPT, Mistral…)
--
-- What: lets an assistant the organiser connected read their wedding and
-- make changes that can be taken back, through /api/mcp, and says in the
-- activity what it changed. Nothing here is reachable by a guest.
--
-- Why a gate in the database: Supabase Auth has no custom scopes, so the
-- token an assistant receives is worth the organiser's whole session. The
-- limits must hold even if that token is used without going through
-- /api/mcp. Such a token carries a `client_id` claim, which a session opened
-- by signing in never has: that claim is what everything below looks at.
--
--   * api_gate.check_request() runs before every Data API request
--     (PostgREST's db-pre-request). Without the claim it returns at once.
--     With it, only the requests listed there go through: no delete, no
--     signature, no sending, no team, no guest link. What is not listed is
--     refused, so a new table or function starts closed to assistants.
--   * weddings is closed to assistants by a restrictive policy: the row
--     holds the text-message key and the group link's code, and an embedded
--     select would reach it from another table. They read
--     assistant_weddings(), which returns neither.
--   * storage.objects (the couple's photos) is closed the same way.
--   * a trigger writes each change an assistant makes to activity_log, under
--     the name of the person who connected it, with the assistant's name.
--     The assistant cannot skip it.
-- ============================================================

-- ---------- who is calling ----------
-- A schema of its own: every API role must be able to run the gate, and
-- union_private is closed to anon. It is not exposed over the Data API.
create schema if not exists api_gate;
revoke all on schema api_gate from public;
grant usage on schema api_gate to anon, authenticated, service_role;

create or replace function api_gate.assistant_client_id()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'client_id', '');
$$;

comment on function api_gate.assistant_client_id() is
  'The OAuth client (an assistant) this request comes from. Null for a person signed in to Union, a guest, or the server.';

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
    'rpc/assistant_weddings',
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

comment on function api_gate.check_request() is
  'Runs before every Data API request (pgrst.db_pre_request). Lets everyone through but assistants, who may only make the requests listed in it.';

revoke all on function api_gate.assistant_client_id() from public;
revoke all on function api_gate.check_request() from public;
grant execute on function api_gate.assistant_client_id() to anon, authenticated, service_role;
grant execute on function api_gate.check_request() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'api_gate.check_request';
notify pgrst, 'reload config';

-- ---------- what no assistant reads ----------
drop policy if exists "Weddings closed to assistants" on public.weddings;
create policy "Weddings closed to assistants"
  on public.weddings as restrictive for all to authenticated
  using ((select api_gate.assistant_client_id()) is null)
  with check ((select api_gate.assistant_client_id()) is null);

do $storage$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage schema absent: nothing to close';
    return;
  end if;
  execute 'drop policy if exists "Files closed to assistants" on storage.objects';
  execute $p$
    create policy "Files closed to assistants"
      on storage.objects as restrictive for all to authenticated
      using ((select api_gate.assistant_client_id()) is null)
      with check ((select api_gate.assistant_client_id()) is null)
  $p$;
end
$storage$;

-- ---------- the weddings an assistant can work on ----------
-- The same people as union_private.can_access_wedding, which it asks.
create or replace function public.assistant_weddings()
returns table (
  id uuid,
  partner_one text,
  partner_two text,
  first_day date,
  last_day date,
  venue_name text,
  city text,
  default_locale text,
  guest_count_target integer,
  allow_rsvp_maybe boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.partner_one, w.partner_two, public.first_day(w), public.last_day(w),
         w.venue_name, w.address_city, w.default_locale, w.guest_count_target, w.allow_rsvp_maybe
  from public.weddings w
  where w.id in (
      select o.id from public.weddings o where o.owner_id = auth.uid()
      union
      select c.wedding_id from public.wedding_collaborators c
      where c.user_id = auth.uid() or lower(c.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    and union_private.can_access_wedding(w.id)
  order by w.created_at, w.id;
$$;

revoke execute on function public.assistant_weddings() from public, anon;
grant execute on function public.assistant_weddings() to authenticated;

-- ---------- what an assistant changed ----------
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
      'legacy'
    )
  );

-- The name the assistant gave itself when it registered.
create or replace function union_private.assistant_name()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  select left(trim(c.client_name), 60) into v_name
  from auth.oauth_clients c
  where c.id::text = api_gate.assistant_client_id();
  return coalesce(nullif(v_name, ''), 'AI');
exception when undefined_table or undefined_column then
  return 'AI';
end;
$$;

revoke all on function union_private.assistant_name() from public, anon, authenticated;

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

revoke all on function union_private.log_assistant_change() from public, anon, authenticated;

drop trigger if exists tasks_log_assistant on public.tasks;
create trigger tasks_log_assistant after insert or update on public.tasks
  for each row execute function union_private.log_assistant_change('task');
drop trigger if exists guests_log_assistant on public.guests;
create trigger guests_log_assistant after insert or update on public.guests
  for each row execute function union_private.log_assistant_change('guest');
drop trigger if exists rsvps_log_assistant on public.rsvps;
create trigger rsvps_log_assistant after insert or update on public.rsvps
  for each row execute function union_private.log_assistant_change('reply');
drop trigger if exists budget_lines_log_assistant on public.budget_lines;
create trigger budget_lines_log_assistant after insert or update on public.budget_lines
  for each row execute function union_private.log_assistant_change('budget_line');
drop trigger if exists guest_page_moments_log_assistant on public.guest_page_moments;
create trigger guest_page_moments_log_assistant after insert or update on public.guest_page_moments
  for each row execute function union_private.log_assistant_change('moment');

-- These two word the change as someone adding a guest in Union, or as the
-- guest replying. When an assistant did it, the line above says it instead.
drop trigger if exists guests_log_activity on public.guests;
create trigger guests_log_activity
  after insert on public.guests
  for each row when (api_gate.assistant_client_id() is null)
  execute function public.log_guest_added();
drop trigger if exists rsvps_log_activity on public.rsvps;
create trigger rsvps_log_activity
  after insert or update on public.rsvps
  for each row when (api_gate.assistant_client_id() is null)
  execute function public.log_rsvp_status_change();

-- ---------- whose assistant is whose ----------
-- Three co-organisers can each connect a Claude: the activity and the list of
-- connected assistants both say whose it is, by the same name.
create or replace function union_private.organiser_name(p_wedding_id uuid, p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select nullif(btrim(p.full_name), '') from public.profiles p where p.id = p_user_id),
    -- A co-organiser: the partner's first name, or their own email.
    (select coalesce(
              case when c.id = w.partner_collaborator_id
                   then nullif(btrim(case w.owner_partner when 2 then w.partner_one else w.partner_two end), '') end,
              c.email)
       from public.weddings w
       join public.wedding_collaborators c on c.wedding_id = w.id and c.user_id = p_user_id
      where w.id = p_wedding_id and w.owner_id <> p_user_id
      limit 1),
    (select case w.owner_partner when 2 then w.partner_two else w.partner_one end
       from public.weddings w where w.id = p_wedding_id),
    'Someone'
  );
$$;
revoke all on function union_private.organiser_name(uuid, uuid) from public, anon, authenticated;

-- Same rule as before (20261226120000), now shared; a blank name counts as none.
create or replace function public.current_actor_label(p_wedding_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select union_private.organiser_name(p_wedding_id, auth.uid());
$$;

-- The assistants that reach a wedding: those its owner and its co-organisers
-- allowed. Seen by the whole team; each person disconnects their own, so only
-- theirs come with the id that takes.
create or replace function public.wedding_assistants(p_wedding_id uuid)
returns table (
  assistant text,
  organiser text,
  is_me boolean,
  client_id uuid,
  granted_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select left(btrim(cl.client_name), 60),
         union_private.organiser_name(p_wedding_id, k.user_id),
         k.user_id = auth.uid(),
         case when k.user_id = auth.uid() then k.client_id end,
         k.granted_at
  from auth.oauth_consents k
  join auth.oauth_clients cl on cl.id = k.client_id and cl.deleted_at is null
  where k.revoked_at is null
    and union_private.can_access_wedding(p_wedding_id)
    and k.user_id in (
      select w.owner_id from public.weddings w where w.id = p_wedding_id
      union
      select c.user_id from public.wedding_collaborators c
      where c.wedding_id = p_wedding_id and c.status = 'active' and c.user_id is not null
    )
  order by k.user_id = auth.uid() desc, 2, k.granted_at desc;
$$;
revoke execute on function public.wedding_assistants(uuid) from public, anon;
grant execute on function public.wedding_assistants(uuid) to authenticated;
