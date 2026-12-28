begin;

-- An organiser's own assistant (20270103090000): what its token may ask for,
-- what it never reads, and the trace it leaves.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(57);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000f1', 'assist-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000f2', 'assist-co@example.test'),
  ('10000000-0000-0000-0000-0000000000f3', 'assist-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, sms_brevo_api_key) values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam', 'secret-key'),
  ('20000000-0000-0000-0000-0000000000f3', '10000000-0000-0000-0000-0000000000f3', 'Other', 'Couple', null);
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000f1', 'assist-co@example.test', '10000000-0000-0000-0000-0000000000f2', 'active', now());
insert into public.guests (id, wedding_id, first_name, last_name) values
  ('30000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Ana', 'Costa'),
  ('30000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f3', 'Not', 'Yours');
delete from public.activity_log;

-- `p_client` null: someone signed in to Union. Otherwise the token of an assistant.
create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.ask(p_method text, p_path text) returns void language plpgsql as $$
begin
  perform set_config('request.method', p_method, true), set_config('request.path', p_path, true);
  perform api_gate.check_request();
end;
$$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.guests, public.rsvps, public.tasks, public.guest_page_moments to authenticated;

-- ---------- the gate is wired, for every role ----------
select ok(
  exists (select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
          where r.rolname = 'authenticator' and 'pgrst.db_pre_request=api_gate.check_request' = any (s.setconfig)),
  'PostgREST runs the gate before every request');
select ok(has_function_privilege(r, 'api_gate.check_request()', 'execute') and has_schema_privilege(r, 'api_gate', 'usage'), r || ' can run the gate')
from unnest(array['anon', 'authenticated', 'service_role']) r;

-- ---------- people and guests go through ----------
select set_config('request.jwt.claims', '', true);
set local role anon;
select lives_ok($$select pg_temp.ask('POST', '/rpc/get_invitation')$$, 'a guest with no token goes through');
reset role;
select pg_temp.act_as('f1', null);
set local role authenticated;
select lives_ok($$select pg_temp.ask('DELETE', '/guests')$$, 'someone signed in to Union can delete');
select lives_ok($$select pg_temp.ask('POST', '/rpc/swap_partners')$$, 'and call any function');
reset role;
select pg_temp.act_as('f1', '');
set local role authenticated;
select lives_ok($$select pg_temp.ask('DELETE', '/guests')$$, 'an empty client is no assistant');
reset role;

-- ---------- an assistant ----------
select pg_temp.act_as('f1', '40000000-0000-0000-0000-0000000000f1');
set local role authenticated;
select lives_ok(format('select pg_temp.ask(%L, %L)', m, p), 'an assistant may ' || m || ' ' || p)
from (values ('GET', '/guests'), ('GET', '/budget_payments'), ('POST', '/rpc/assistant_weddings'), ('POST', '/rpc/assistant_remove'), ('POST', '/rpc/assistant_add_offer'), ('POST', '/rpc/assistant_update_offer'), ('PATCH', '/budget_suppliers'), ('POST', '/rpc/assistant_changes'), ('POST', '/rpc/undo_assistant_changes'), ('GET', '/stay_beds'), ('GET', '/seating_tables'), ('POST', '/tasks'), ('PATCH', '/guests'), ('PATCH', '/budget_lines')) a (m, p);
select throws_ok(format('select pg_temp.ask(%L, %L)', m, p), '42501', null, 'an assistant may not ' || m || ' ' || p)
from (values
  ('DELETE', '/guests'), ('DELETE', '/tasks'), ('PUT', '/tasks'),
  ('GET', '/weddings'), ('PATCH', '/weddings'), ('GET', '/wedding_collaborators'), ('POST', '/wedding_collaborators'),
  ('PATCH', '/budget_quotes'), ('POST', '/rpc/save_budget_quote'), ('POST', '/rpc/save_seating_plan'), ('POST', '/budget_payments'),
  ('POST', '/rpc/owner_merge_guests'), ('POST', '/rpc/reset_guest_access'), ('GET', '/rpc/swap_partners'), ('POST', '/rpc/graphql'),
  ('POST', '/rpc/wedding_assistants'), ('GET', '/'), ('', '')
) a (m, p);

-- What is closed even through an embedded select.
select is_empty($$select 1 from public.weddings$$, 'it does not read the wedding itself, with its keys');
select results_eq(
  $$select id, partner_one from public.assistant_weddings()$$,
  $$values ('20000000-0000-0000-0000-0000000000f1'::uuid, 'Alex')$$,
  'it lists the weddings of the person, and no other');
select results_eq(
  $$select first_name from public.guests$$, $$values ('Ana')$$,
  'it reads the guests of that wedding only');

-- ---------- the trace ----------
insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000f1', 'Call the band');
insert into public.guests (wedding_id, first_name) values ('20000000-0000-0000-0000-0000000000f1', 'Ben');
insert into public.rsvps (guest_id, status) values ('30000000-0000-0000-0000-0000000000f1', 'attending')
  on conflict (guest_id) do update set status = excluded.status;
insert into public.guest_page_moments (wedding_id, day, title, visibility)
  values ('20000000-0000-0000-0000-0000000000f1', '2027-06-12', '{"fr": "Dîner"}', 'organisers');
update public.tasks set title = title;
reset role;
select results_eq(
  $$select action_key, action_data ->> 'kind', action_data ->> 'name', action_data ->> 'via' from public.activity_log order by action_data ->> 'kind'$$,
  $$values ('assistant_added', 'guest', 'Ben', 'AI'), ('assistant_added', 'moment', 'Dîner', 'AI'),
           ('assistant_changed', 'reply', 'Ana Costa', 'AI'), ('assistant_added', 'task', 'Call the band', 'AI')$$,
  'each change is written once, with what it touched, and one that changes nothing is not');

delete from public.activity_log;
select pg_temp.act_as('f1', null);
set local role authenticated;
insert into public.guests (wedding_id, first_name) values ('20000000-0000-0000-0000-0000000000f1', 'Cleo');
insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000f1', 'By hand');
select isnt_empty($$select 1 from public.weddings$$, 'the person still reads their wedding');
reset role;
select results_eq($$select action_key from public.activity_log$$, $$values ('guest_added')$$, 'what a person does is logged as before');

-- ---------- others ----------
select pg_temp.act_as('f2', '40000000-0000-0000-0000-0000000000f1');
set local role authenticated;
select is((select count(*) from public.assistant_weddings()), 1::bigint, 'a co-organiser''s assistant reaches the wedding too');
reset role;
select pg_temp.act_as('f3', '40000000-0000-0000-0000-0000000000f1');
set local role authenticated;
select results_eq($$select partner_one from public.assistant_weddings()$$, $$values ('Other')$$, 'an outsider''s assistant only reaches their own');
select throws_ok(
  $$insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000f1', 'Intruder')$$,
  '42501', null, 'and writes nothing here');
reset role;
select ok(not has_function_privilege('anon', 'public.assistant_weddings()', 'execute'), 'signed-out visitors cannot list weddings');

-- ---------- whose assistant is whose ----------
insert into auth.oauth_clients (id, client_name, registration_type, redirect_uris, grant_types, token_endpoint_auth_method, client_secret_hash)
select ('40000000-0000-0000-0000-0000000000f' || n)::uuid, name, 'dynamic', 'https://a.example', 'authorization_code', 'client_secret_post', 'x'
from (values (1, 'Claude'), (2, 'Claude'), (3, 'Claude'), (4, 'Old one')) c (n, name);
insert into auth.oauth_consents (id, user_id, client_id, scopes, granted_at, revoked_at)
select gen_random_uuid(), ('10000000-0000-0000-0000-0000000000f' || person)::uuid, ('40000000-0000-0000-0000-0000000000f' || client)::uuid, 'email', now(), case when gone then now() end
from (values (1, 1, false), (2, 2, false), (3, 3, false), (1, 4, true)) c (person, client, gone);

delete from public.activity_log;
select pg_temp.act_as('f2', '40000000-0000-0000-0000-0000000000f2');
set local role authenticated;
insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000f1', 'By their Claude');
reset role;
select results_eq($$select actor_label, action_data ->> 'via' from public.activity_log$$, $$values ('assist-co@example.test', 'Claude')$$,
  'a co-organiser''s assistant is logged under that co-organiser, by email while they have no name');
insert into public.profiles (id, full_name) values ('10000000-0000-0000-0000-0000000000f2', 'Kim')
  on conflict (id) do update set full_name = excluded.full_name;
select pg_temp.act_as('f2', null);
set local role authenticated;
select results_eq(
  $$select assistant, organiser, is_me, client_id from public.wedding_assistants('20000000-0000-0000-0000-0000000000f1')$$,
  $$values ('Claude', 'Kim', true, '40000000-0000-0000-0000-0000000000f2'::uuid), ('Claude', 'Alex', false, null)$$,
  'two Claudes are told apart by who connected them; a disconnected one and an outsider''s are not listed');
reset role;
select pg_temp.act_as('f3', null);
set local role authenticated;
select is_empty($$select 1 from public.wedding_assistants('20000000-0000-0000-0000-0000000000f1')$$, 'an outsider sees none');
reset role;
delete from public.wedding_collaborators where user_id = '10000000-0000-0000-0000-0000000000f2';
select pg_temp.act_as('f1', null);
set local role authenticated;
select results_eq($$select organiser from public.wedding_assistants('20000000-0000-0000-0000-0000000000f1')$$, $$values ('Alex')$$, 'someone who left the team leaves the list, with their assistant');
reset role;
update public.profiles set full_name = '  ' where id = '10000000-0000-0000-0000-0000000000f1';
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000f1'), 'Alex', 'a blank profile name falls back to the wedding''s');
select ok(not has_function_privilege('anon', 'public.wedding_assistants(uuid)', 'execute'), 'signed-out visitors cannot list assistants');
select ok(not has_function_privilege('authenticated', 'union_private.organiser_name(uuid, uuid)', 'execute'), 'nobody can ask for a name directly');

select * from finish();
rollback;
