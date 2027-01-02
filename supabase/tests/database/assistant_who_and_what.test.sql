begin;

-- Who an assistant acts for, what the activity says it changed, and which
-- changes can still be undone (20270108100000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(26);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'who-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'who-partner@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'who-planner@example.test'),
  ('10000000-0000-0000-0000-0000000000e4', 'who-outsider@example.test');
insert into public.profiles (id, full_name) values ('10000000-0000-0000-0000-0000000000e3', 'Kim Planner')
  on conflict (id) do update set full_name = excluded.full_name;
insert into public.weddings (id, owner_id, partner_one, partner_two, owner_partner) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 2);
insert into public.wedding_collaborators (id, wedding_id, email, user_id, status, joined_at) values
  ('50000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', 'who-partner@example.test', '10000000-0000-0000-0000-0000000000e2', 'active', now()),
  ('50000000-0000-0000-0000-0000000000e3', '20000000-0000-0000-0000-0000000000e1', 'who-planner@example.test', '10000000-0000-0000-0000-0000000000e3', 'active', now());

create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.i(p text) returns uuid language sql immutable as $$ select ('60000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function pg_temp.w() returns uuid language sql immutable as $$ select '20000000-0000-0000-0000-0000000000e1'::uuid $$;
create function pg_temp.me() returns text language sql as $$
  select concat_ws(' / ', coalesce(my_name, '-'), my_role, coalesce(my_partner::text, '-')) from public.assistant_weddings() where id = pg_temp.w();
$$;
-- The newest line about someone, without what every line has.
create function pg_temp.said(p text) returns jsonb language sql security definer as $$
  select l.action_data - 'via' - 'name' - 'fields' from public.activity_log l join union_private.assistant_changes c on c.activity_id = l.id
  where c.row_id = pg_temp.i(p) order by c.seq desc limit 1;
$$;
create function pg_temp.fields(p text) returns jsonb language sql security definer as $$
  select l.action_data -> 'fields' from public.activity_log l join union_private.assistant_changes c on c.activity_id = l.id
  where c.row_id = pg_temp.i(p) order by c.seq desc limit 1;
$$;
-- What can still go back, oldest first.
create function pg_temp.blocked(p text) returns text language sql as $$
  select string_agg(coalesce(c.blocked, 'ok'), ',' order by n desc) from (select x.*, row_number() over () n from public.assistant_changes(pg_temp.w()) x) c where c.row_id = pg_temp.i(p);
$$;
create function pg_temp.undo_all(p text) returns text language sql as $$
  select string_agg(coalesce(u.reason, 'undone'), ',') from public.undo_assistant_changes(pg_temp.w(), (select array_agg(activity_id) from public.assistant_changes(pg_temp.w()) where row_id = pg_temp.i(p))) u;
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.guests, public.rsvps, public.tasks, public.room_blocks, public.budget_lines, public.budget_suppliers, public.budget_quotes, public.budget_quote_lines to authenticated;

insert into public.room_blocks (id, wedding_id, name) values (pg_temp.i('a1'), pg_temp.w(), 'Bastide');
insert into public.stay_rooms (id, wedding_id, room_block_id, name) values (pg_temp.i('b1'), pg_temp.w(), pg_temp.i('a1'), 'Blue');
insert into public.stay_beds (id, wedding_id, room_id, kind, sleeps, sort_order) values
  (pg_temp.i('d0'), pg_temp.w(), pg_temp.i('b1'), 'double', 2, 1), (pg_temp.i('d1'), pg_temp.w(), pg_temp.i('b1'), 'single', 1, 2), (pg_temp.i('d2'), pg_temp.w(), pg_temp.i('b1'), 'single', 1, 3);
insert into public.guests (id, wedding_id, first_name, own_lodging) values (pg_temp.i('01'), pg_temp.w(), 'Anne', true), (pg_temp.i('02'), pg_temp.w(), 'Boris', false);

insert into public.budget_lines (id, wedding_id, name) values (pg_temp.i('71'), pg_temp.w(), 'Tent'), (pg_temp.i('72'), pg_temp.w(), 'Flowers');
insert into public.budget_suppliers (id, wedding_id, name) values (pg_temp.i('81'), pg_temp.w(), 'Fleurs & Co');
insert into public.budget_quotes (id, wedding_id, supplier_id, unit_price, is_flat) values (pg_temp.i('91'), pg_temp.w(), pg_temp.i('81'), 120, true);
insert into public.budget_quote_lines (quote_id, line_id, wedding_id) values (pg_temp.i('91'), pg_temp.i('71'), pg_temp.w());

-- ---------- who ----------
set local role authenticated;
select pg_temp.act_as('e1', 'client-1');
select is(pg_temp.me(), 'Sam / owner / 2', 'the owner is the one of the couple the wedding says');
select pg_temp.act_as('e2', 'client-2');
select is(pg_temp.me(), '- / co_organiser / -', 'a co-organiser is not taken for the partner');
reset role;
update public.weddings set partner_collaborator_id = '50000000-0000-0000-0000-0000000000e2' where id = pg_temp.w();
set local role authenticated;
select is(pg_temp.me(), 'Alex / co_organiser / 1', 'until the wedding says so');
select pg_temp.act_as('e3', 'client-3');
select is(pg_temp.me(), 'Kim Planner / co_organiser / -', 'a planner is neither, under their own name');
select pg_temp.act_as('e4', 'client-4');
select is(pg_temp.me(), null, 'an outsider sees no wedding');

-- ---------- what changed ----------
select pg_temp.act_as('e1', 'client-1');
select lives_ok($$select public.assistant_set_stay(pg_temp.w(), array[pg_temp.i('01')], '{}', pg_temp.i('a1'), pg_temp.i('b1'), pg_temp.i('d2'))$$, 'Anne is given a bed');
select is(pg_temp.said('01'), '{"kind": "guest", "from": {"own": true}, "to": {"place": "Bastide", "room": "Blue", "bed": "single", "bed_number": 2}}'::jsonb, 'the line says from where to where, the bed as the page numbers it');
select lives_ok($$select public.assistant_set_stay(pg_temp.w(), array[pg_temp.i('01')], '{}', pg_temp.i('a1'), pg_temp.i('b1'), pg_temp.i('d0'))$$, 'then another');
select is(pg_temp.said('01') -> 'to', '{"place": "Bastide", "room": "Blue", "bed": "double"}'::jsonb, 'a bed alone of its kind has no number');
update public.guests set phone = '+33600000000', notes = 'Secret' where id = pg_temp.i('02');
select is(pg_temp.said('02'), '{"kind": "guest"}'::jsonb, 'nothing about beds when none changed');
select ok(pg_temp.fields('02') ?& array['phone', 'notes'], 'which fields changed is kept');
reset role;
select is((select count(*)::int from public.activity_log where action_data::text like '%Secret%' or action_data::text like '%+336%'), 0, 'and never their values');
set local role authenticated;
insert into public.rsvps (id, guest_id, status) values (pg_temp.i('f2'), pg_temp.i('02'), 'attending')
  on conflict (guest_id) do update set status = excluded.status;
reset role;
select is(
  (select jsonb_build_object('from', action_data ->> 'reply_from', 'to', action_data ->> 'reply_to') from public.activity_log where action_data ->> 'kind' = 'reply'),
  '{"from": "pending", "to": "attending"}'::jsonb, 'a reply is said before and after');
set local role authenticated;
-- An offer writes its own line, not through the trigger of the other tables.
select lives_ok($$select public.assistant_update_offer(pg_temp.w(), pg_temp.i('91'), '{"unit_price": 90}', array[pg_temp.i('71'), pg_temp.i('72')], false)$$, 'an offer is corrected');
select is(pg_temp.fields('91'), '["lines", "unit_price"]'::jsonb, 'its line says the price and the lines it covers');
insert into public.tasks (id, wedding_id, title) values (pg_temp.i('c1'), pg_temp.w(), 'Call the band');
select is(pg_temp.said('c1'), '{"kind": "task"}'::jsonb, 'what is added needs no detail');

-- ---------- what can still go back ----------
select is(pg_temp.blocked('01'), 'changed_since,ok', 'the first move was written over by the second, which can go back');
select is(pg_temp.undo_all('01'), 'undone,undone', 'and both go back together');
select is((select own_lodging and room_block_id is null from public.guests where id = pg_temp.i('01')), true, 'to where Anne slept at first');
reset role;
select is((select action_data -> 'to' ->> 'bed' from public.activity_log where action_key = 'assistant_undone' order by (action_data -> 'from' ? 'own') desc limit 1), 'single', 'the line of an undo keeps the detail');
set local role authenticated;
select is(pg_temp.blocked('c1'), 'ok', 'a task just added can go');
select pg_temp.act_as('e1', null);
update public.tasks set note = 'By hand' where id = pg_temp.i('c1');
select is(pg_temp.blocked('c1'), 'changed_since', 'not once someone worked on it');
select is(pg_temp.undo_all('c1'), 'changed_since', 'as the undo itself says');

-- ---------- closed to others ----------
select pg_temp.act_as('e4', null);
select is_empty($$select 1 from public.assistant_changes(pg_temp.w())$$, 'an outsider sees no change');
reset role;
select ok(not has_function_privilege('anon', f, 'execute'), 'signed-out visitors cannot call ' || f)
from unnest(array['public.assistant_changes(uuid)', 'public.assistant_weddings()']) f;

select * from finish();
rollback;
