begin;

-- An assistant takes back what it added (20270104090000), and nothing else.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(24);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'remove-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'remove-co@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'remove-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, default_locale) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'fr');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000e1', 'remove-co@example.test', '10000000-0000-0000-0000-0000000000e2', 'active', now());
insert into public.tasks (id, wedding_id, title) values
  ('60000000-0000-0000-0000-0000000000e0', '20000000-0000-0000-0000-0000000000e1', 'Typed in Union');

create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.remove(p_kind text, p_last text[], p_remove boolean default true) returns text language sql as $$
  select string_agg(coalesce(refused, 'ok'), ',' order by id) from public.assistant_remove_added(
    '20000000-0000-0000-0000-0000000000e1', p_kind,
    (select array_agg(('60000000-0000-0000-0000-0000000000' || l)::uuid) from unnest(p_last) l), p_remove);
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.guests, public.rsvps, public.tasks, public.guest_page_moments, public.budget_lines to authenticated;

select ok(not has_function_privilege('anon', 'public.assistant_remove_added(uuid, text, uuid[], boolean)', 'execute'), 'signed-out visitors cannot call it');
select ok(not has_table_privilege('authenticated', 'union_private.assistant_additions', 'select, insert, update, delete'), 'nobody reaches the list of additions directly');

-- ---------- the assistant adds ----------
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
insert into public.tasks (id, wedding_id, title) values
  ('60000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Test one'),
  ('60000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', 'Test two');
insert into public.guests (id, wedding_id, first_name) values
  ('60000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000e1', 'Silent'),
  ('60000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000e1', 'Replied');
insert into public.budget_lines (id, wedding_id, name) values
  ('60000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000e1', 'Tent'),
  ('60000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000e1', 'Paid');
insert into public.guest_page_moments (id, wedding_id, day, title, visibility) values
  ('60000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000e1', '2027-06-12', '{"fr": "Montage"}', 'organisers'),
  ('60000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-0000000000e1', '2027-06-12', '{"fr": "Dîner"}', 'organisers');
reset role;
-- Then others build on some of it.
select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
insert into public.rsvps (guest_id, status) values ('60000000-0000-0000-0000-0000000000a2', 'attending')
  on conflict (guest_id) do update set status = excluded.status;
insert into public.budget_payments (wedding_id, line_id, label, amount) values
  ('20000000-0000-0000-0000-0000000000e1', '60000000-0000-0000-0000-0000000000b2', 'Deposit', 10);
update public.guest_page_moments set visibility = 'guests' where id = '60000000-0000-0000-0000-0000000000c2';

-- ---------- who may not ----------
select pg_temp.act_as('e1', null);
set local role authenticated;
select throws_ok($$select pg_temp.remove('task', '{e1}')$$, '42501', null, 'a plain session has no use for it');
reset role;
select pg_temp.act_as('e3', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select throws_ok($$select pg_temp.remove('task', '{e1}')$$, '42501', null, 'an outsider''s assistant is refused');
reset role;
select pg_temp.act_as('e2', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is(pg_temp.remove('task', '{e1}'), 'not_added', 'a co-organiser''s assistant does not remove what mine added');
reset role;

-- ---------- what it may and may not remove ----------
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e2');
set local role authenticated;
select throws_ok($$select pg_temp.remove('wedding', '{e1}')$$, '22023', null, 'an unknown kind is refused');
select throws_ok($$select pg_temp.remove('task', '{}')$$, '22023', null, 'and an empty list');
select is(pg_temp.remove('task', '{e0}'), 'not_added', 'what was typed in Union stays');
select is(pg_temp.remove('guest', '{e1}'), 'not_added', 'a task is not removed as a guest');
select is(pg_temp.remove('guest', '{a2}'), 'replied', 'a guest with a reply stays');
select is(pg_temp.remove('budget_line', '{b2}'), 'has_offer_or_payment', 'a line with a payment stays');
select is(pg_temp.remove('moment', '{c2}'), 'seen_by_guests', 'a moment guests see stays');
select is(pg_temp.remove('task', '{e0,e1}'), 'not_added,ok', 'one refusal is said');
select is((select count(*) from public.tasks), 3::bigint, 'and then nothing is removed');
select is(pg_temp.remove('task', '{e1,e2}', false), 'ok,ok', 'it can look first');
select is((select count(*) from public.tasks), 3::bigint, 'which removes nothing');
select is(
  (select details from public.assistant_remove_added('20000000-0000-0000-0000-0000000000e1', 'guest', '{60000000-0000-0000-0000-0000000000a1}')),
  '{"name": "Silent"}'::jsonb, 'and gives what is there, never the guest''s link');
select is(pg_temp.remove('task', '{e1,e2}'), 'ok,ok', 'it removes tasks, from another of my assistants too');
select is(pg_temp.remove('guest', '{a1}') || pg_temp.remove('budget_line', '{b1}') || pg_temp.remove('moment', '{c1}'), 'okokok', 'a guest, a line and a moment');
select results_eq($$select title from public.tasks$$, $$values ('Typed in Union')$$, 'only the typed task is left');
select results_eq($$select first_name from public.guests$$, $$values ('Replied')$$, 'and the guest who replied');
select is(pg_temp.remove('task', '{e1}'), 'not_added', 'removing twice says it is not there');
reset role;

select results_eq(
  $$select actor_label, action_data ->> 'kind', action_data ->> 'name' from public.activity_log where action_key = 'assistant_removed' order by 2, 3$$,
  $$values ('Alex', 'budget_line', 'Tent'), ('Alex', 'guest', 'Silent'), ('Alex', 'moment', 'Montage'), ('Alex', 'task', 'Test one'), ('Alex', 'task', 'Test two')$$,
  'each removal is in the activity');
select is((select count(*) from union_private.assistant_additions), 3::bigint, 'and forgotten from the list');

select * from finish();
rollback;
