begin;

-- What an assistant removes, adds as an offer, and how both are undone
-- (20270104100000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(67);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'undo-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'undo-co@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'undo-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, default_locale) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'fr'),
  ('20000000-0000-0000-0000-0000000000e3', '10000000-0000-0000-0000-0000000000e3', 'Other', 'Couple', 'fr');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000e1', 'undo-co@example.test', '10000000-0000-0000-0000-0000000000e2', 'active', now());
insert into public.tasks (id, wedding_id, title) values
  ('60000000-0000-0000-0000-0000000000e0', '20000000-0000-0000-0000-0000000000e1', 'Typed in Union'),
  ('60000000-0000-0000-0000-0000000000ef', '20000000-0000-0000-0000-0000000000e3', 'Not yours');

create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.i(p text) returns uuid language sql immutable as $$ select ('60000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function pg_temp.w() returns uuid language sql immutable as $$ select '20000000-0000-0000-0000-0000000000e1'::uuid $$;
create function pg_temp.remove(p_kind text, p_last text[], p_mode text default 'if_clear') returns text language sql as $$
  select string_agg(coalesce(refused, nullif(array_to_string(cautions, '+'), ''), 'ok'), ',' order by id)
  from public.assistant_remove(pg_temp.w(), p_kind, (select array_agg(pg_temp.i(l)) from unnest(p_last) l), p_mode);
$$;
-- The line of activity of the last change to a row, whoever asks.
create function pg_temp.line(p text, p_action text) returns uuid language sql security definer as $$
  select activity_id from union_private.assistant_changes where row_id = pg_temp.i(p) and action = p_action order by seq desc limit 1;
$$;
create function pg_temp.undo(p text, p_action text) returns text language sql as $$
  select string_agg(coalesce(reason, 'undone'), ',') from public.undo_assistant_changes(pg_temp.w(), array[pg_temp.line(p, p_action)]);
$$;
-- Everything the wedding holds, to compare before and after.
create function pg_temp.everything() returns jsonb language sql security definer set timezone = 'UTC' as $$
  select jsonb_build_object(
    'guests', (select jsonb_agg(to_jsonb(t) order by t.id) from public.guests t),
    'rsvps', (select jsonb_agg(to_jsonb(t) order by t.id) from public.rsvps t),
    'members', (select jsonb_agg(to_jsonb(t) order by t.guest_id) from public.guest_group_members t),
    'answers', (select jsonb_agg(to_jsonb(t) order by t.id) from public.form_responses t),
    'relations', (select jsonb_agg(to_jsonb(t) order by t.from_guest, t.to_guest, t.kind) from public.guest_relationships t),
    'wishes', (select jsonb_agg(to_jsonb(t) order by t.guest_a) from public.seating_wishes t),
    'tasks', (select jsonb_agg(to_jsonb(t) order by t.id) from public.tasks t),
    'lines', (select jsonb_agg(to_jsonb(t) order by t.id) from public.budget_lines t),
    'quotes', (select jsonb_agg(to_jsonb(t) order by t.id) from public.budget_quotes t),
    'covered', (select jsonb_agg(to_jsonb(t) order by t.quote_id, t.line_id) from public.budget_quote_lines t),
    'filed', (select jsonb_agg(to_jsonb(t) order by t.line_id) from public.budget_line_moments t),
    'payments', (select jsonb_agg(to_jsonb(t) order by t.id) from public.budget_payments t),
    'moments', (select jsonb_agg(to_jsonb(t) order by t.id) from public.guest_page_moments t),
    'steps', (select jsonb_agg(to_jsonb(t) order by t.moment_id) from public.moment_steps t));
$$;
create temp table kept (name text primary key, held jsonb);
grant execute on all functions in schema pg_temp to anon, authenticated;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.guests, public.rsvps, public.tasks, public.guest_page_moments, public.budget_lines, public.guest_groups, public.guest_group_members,
  public.budget_suppliers, public.budget_quotes, public.budget_quote_lines to authenticated;
grant delete on public.budget_quote_lines to authenticated;

-- ---------- who may call what ----------
select ok(not has_function_privilege('anon', f, 'execute'), 'signed-out visitors cannot call ' || f)
from unnest(array['public.assistant_remove(uuid, text, uuid[], text)', 'public.assistant_add_offer(uuid, uuid, text, jsonb, uuid[])', 'public.assistant_changes(uuid)', 'public.undo_assistant_changes(uuid, uuid[])']) f;
select ok(not has_table_privilege('authenticated', 'union_private.assistant_changes', 'select, insert, update, delete'), 'nobody reads what is kept');
select is_empty(
  $$select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'union_private' and (p.proname like 'assistant\_%' or p.proname in ('put_back_row', 'log_assistant', 'log_assistant_change'))
      and has_function_privilege('authenticated', p.oid, 'execute')$$, 'nor calls the helpers directly');
select bag_eq(
  $$select conrelid::regclass::text || ' ' || confdeltype::text || ' ' || confrelid::regclass::text from pg_constraint
    where contype = 'f' and confrelid in ('public.guests'::regclass, 'public.tasks'::regclass, 'public.budget_lines'::regclass, 'public.guest_page_moments'::regclass, 'public.budget_quotes'::regclass, 'public.budget_suppliers'::regclass)$$,
  $$values ('budget_line_moments c budget_lines'), ('budget_line_moments c guest_page_moments'), ('budget_payments n budget_lines'), ('budget_payments n budget_quotes'),
    ('budget_payments c budget_suppliers'), ('budget_quotes c budget_suppliers'), ('budget_supplier_contacts c budget_suppliers'), ('guest_page_moments n budget_suppliers'),
    ('budget_quote_lines c budget_lines'), ('budget_quote_lines c budget_quotes'), ('form_responses c guests'), ('guest_group_members c guests'),
    ('guest_relationships c guests'), ('guest_relationships c guests'), ('guests n guests'), ('moment_steps c guest_page_moments'), ('moment_steps c guest_page_moments'),
    ('rsvps c guests'), ('seating_wishes c guests'), ('seating_wishes c guests')$$,
  'everything that goes with a removed row is known to assistant_snapshot(): add a new table there first');

-- ---------- the assistant adds ----------
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
insert into public.tasks (id, wedding_id, title) values (pg_temp.i('e1'), pg_temp.w(), 'Test one'), (pg_temp.i('e2'), pg_temp.w(), 'Test two');
insert into public.guests (id, wedding_id, first_name, email) values (pg_temp.i('a1'), pg_temp.w(), 'Silent', 's@example.test'), (pg_temp.i('a2'), pg_temp.w(), 'Replied', null);
insert into public.budget_lines (id, wedding_id, name) values (pg_temp.i('b1'), pg_temp.w(), 'Tent'), (pg_temp.i('b2'), pg_temp.w(), 'Flowers');
insert into public.guest_page_moments (id, wedding_id, day, title, visibility) values
  (pg_temp.i('c1'), pg_temp.w(), '2027-06-12', '{"fr": "Montage"}', 'organisers'), (pg_temp.i('c2'), pg_temp.w(), '2027-06-12', '{"fr": "Dîner"}', 'organisers');
reset role;

-- Then people build on some of it.
select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
insert into public.rsvps (guest_id, status, dietary_notes, responded_at) values (pg_temp.i('a2'), 'attending', 'No nuts', now());
insert into public.guest_groups (id, wedding_id, name) values (pg_temp.i('91'), pg_temp.w(), 'Amis');
insert into public.guest_group_members (guest_id, group_id) values (pg_temp.i('a2'), pg_temp.i('91'));
insert into public.guest_relationships (wedding_id, from_guest, to_guest, kind) values (pg_temp.w(), pg_temp.i('a1'), pg_temp.i('a2'), 'partner_of'), (pg_temp.w(), pg_temp.i('a2'), pg_temp.i('a1'), 'partner_of');
insert into public.seating_wishes (wedding_id, guest_a, guest_b, kind) values (pg_temp.w(), pg_temp.i('a1'), pg_temp.i('a2'), 'split');
update public.guests set added_by_guest_id = pg_temp.i('a2') where id = pg_temp.i('a1');
update public.guests set email = 'own@example.test', phone = '+33612345678' where id = pg_temp.i('a2');
update public.guests set email_source = 'guest', email_confirmed_at = now() where id = pg_temp.i('a2');
insert into public.seating_tables (id, wedding_id, name, capacity) values (pg_temp.i('92'), pg_temp.w(), 'One', 8);
update public.guests set seating_table_id = pg_temp.i('92'), seat_index = 3 where id = pg_temp.i('a2');
insert into public.budget_suppliers (id, wedding_id, name) values (pg_temp.i('51'), pg_temp.w(), 'Fleurs & Co');
insert into public.budget_quotes (id, wedding_id, supplier_id, unit_price, chosen_at) values
  (pg_temp.i('d1'), pg_temp.w(), pg_temp.i('51'), 300, now()), (pg_temp.i('d2'), pg_temp.w(), pg_temp.i('51'), 900, null);
insert into public.budget_quote_lines (quote_id, line_id, wedding_id, supply_status) values
  (pg_temp.i('d1'), pg_temp.i('b2'), pg_temp.w(), 'ordered'), (pg_temp.i('d2'), pg_temp.i('b1'), pg_temp.w(), 'todo'), (pg_temp.i('d2'), pg_temp.i('b2'), pg_temp.w(), 'todo');
insert into public.budget_payments (id, wedding_id, line_id, supplier_id, quote_id, label, amount) values
  (pg_temp.i('f1'), pg_temp.w(), pg_temp.i('b2'), null, null, 'Vases', 10), (pg_temp.i('f2'), pg_temp.w(), null, pg_temp.i('51'), pg_temp.i('d1'), 'Deposit', 50);
update public.guest_page_moments set visibility = 'guests' where id = pg_temp.i('c2');
insert into public.moment_steps (moment_id, step_id, wedding_id) values (pg_temp.i('c1'), pg_temp.i('c2'), pg_temp.w());
insert into public.budget_line_moments (line_id, moment_id, wedding_id) values (pg_temp.i('b2'), pg_temp.i('c2'), pg_temp.w());
delete from public.activity_log where action_key = 'rsvp_attending';
insert into kept values ('full', pg_temp.everything());

-- ---------- who may not ----------
select pg_temp.act_as('e1', null);
set local role authenticated;
select throws_ok($$select pg_temp.remove('task', '{e1}')$$, '42501', null, 'a plain session removes in Union, not here');
select throws_ok($$select public.assistant_add_offer(pg_temp.w(), null, 'X', '{}', array[pg_temp.i('b1')])$$, '42501', null, 'nor adds offers here');
reset role;
select pg_temp.act_as('e3', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select throws_ok($$select pg_temp.remove('task', '{e1}', 'confirmed')$$, '42501', null, 'an outsider''s assistant is refused');
select throws_ok($$select pg_temp.undo('e1', 'added')$$, '42501', null, 'and undoes nothing');
select is_empty($$select 1 from public.assistant_changes(pg_temp.w())$$, 'nor sees what could be');
select throws_ok($$select public.assistant_add_offer(pg_temp.w(), null, 'Intruder', '{"unit_price": 1}', array[pg_temp.i('b1')])$$, '42501', null, 'nor adds an offer');
reset role;
select pg_temp.act_as('e2', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is(pg_temp.remove('task', '{e1}'), 'not_added_by_you', 'a co-organiser''s assistant asks before removing what mine added');
select is(pg_temp.undo('e1', 'added'), 'not_found', 'and does not undo what mine did');
select is_empty($$select 1 from public.assistant_changes(pg_temp.w())$$, 'nor sees it');
reset role;

-- ---------- what goes at once, and what asks first ----------
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e2');
set local role authenticated;
select throws_ok($$select pg_temp.remove('wedding', '{e1}')$$, '22023', null, 'an unknown kind is refused');
select throws_ok($$select pg_temp.remove('task', '{}')$$, '22023', null, 'and an empty list');
select throws_ok($$select pg_temp.remove('task', '{e1}', 'now')$$, '22023', null, 'and an unknown mode');
select is(pg_temp.remove('task', '{ef}', 'confirmed'), 'not_found', 'another wedding''s task is not found');
select is(pg_temp.remove('guest', '{e1}', 'confirmed'), 'not_found', 'a task is not removed as a guest');
select is(pg_temp.remove('task', '{e0}'), 'not_added_by_you', 'what was typed in Union asks first');
select is(pg_temp.remove('guest', '{a2}'), 'replied', 'and a guest with a reply');
select is(pg_temp.remove('budget_line', '{b2}'), 'has_offers+has_payments', 'a line with offers and a payment');
select is(pg_temp.remove('moment', '{c2}'), 'seen_by_guests', 'a moment guests see');
select is(pg_temp.remove('offer', '{d1}'), 'not_added_by_you+chosen+has_payments', 'an offer chosen and paid');
select is(pg_temp.remove('task', '{e0,e1}'), 'not_added_by_you,ok', 'one of them is enough');
select is(pg_temp.remove('task', '{e1,e2}', 'look'), 'ok,ok', 'it can look first');
reset role;
select is(pg_temp.everything(), (select held from kept), 'and nothing has gone so far');
set local role authenticated;
select unalike((select details::text from public.assistant_remove(pg_temp.w(), 'guest', array[pg_temp.i('a1')])), '%token%', 'the guest''s link is never given');
select is(pg_temp.remove('task', '{e1,e2}'), 'ok,ok', 'what it added goes at once, from another of my assistants too');
select is(pg_temp.remove('task', '{e0}', 'confirmed'), 'not_added_by_you', 'a yes removes what was typed in Union');
select is((select count(*) from public.tasks), 0::bigint, 'all three are gone');
select is(pg_temp.remove('guest', '{a1,a2}', 'confirmed'), 'ok,replied', 'so does a yes for guests who are a couple');
select is(pg_temp.remove('budget_line', '{b2}', 'confirmed') || ' ' || pg_temp.remove('moment', '{c2}', 'confirmed'), 'has_offers+has_payments seen_by_guests', 'for a line and a moment');
select is((select count(*) from public.budget_quotes) || ' ' || (select count(*) from public.guests), '1 0', 'the offer for that line alone went too');
select is(pg_temp.remove('task', '{e1}'), 'not_found', 'removing twice says it is not there');
reset role;
select bag_eq(
  $$select action_data ->> 'kind' as kind, action_data ->> 'name' as name from public.activity_log where wedding_id = pg_temp.w() and action_key like 'assistant\_%' and action_key <> 'assistant_added'$$,
  $$values ('budget_line', 'Flowers'), ('guest', 'Replied'), ('guest', 'Silent'), ('moment', 'Dîner'), ('task', 'Test one'), ('task', 'Test two'), ('task', 'Typed in Union')$$,
  'each removal is one line of activity, and what it took along is not another');

-- ---------- undone, all of it comes back ----------
select pg_temp.act_as('e2', null);
set local role authenticated;
select is((select count(*) from public.assistant_changes(pg_temp.w()) where action = 'removed'), 7::bigint, 'any organiser sees in Union what can be undone');
select is((select count(distinct batch) from public.assistant_changes(pg_temp.w())), 1::bigint, 'grouped by call (all in one transaction here)');
select results_eq(
  $$select reason from public.undo_assistant_changes(pg_temp.w(), (select array_agg(activity_id) from public.assistant_changes(pg_temp.w()) where action = 'removed'))$$,
  $$select null::text from generate_series(1, 7)$$, 'and undoes it');
reset role;
select is(pg_temp.everything(), (select held from kept), 'guests with their link, reply and seat, offers, payments and links between them: as before');
select is((select count(*) from public.activity_log where wedding_id = pg_temp.w() and action_key in ('guest_added', 'rsvp_attending')), 0::bigint, 'without saying that guests were added or replied');
select results_eq(
  $$select distinct actor_label, action_data ->> 'action' from public.activity_log where wedding_id = pg_temp.w() and action_key = 'assistant_undone'$$,
  $$values ('undo-co@example.test', 'removed')$$, 'it says who undid it');
set local role authenticated;
select is(pg_temp.undo('a2', 'removed'), 'already_undone', 'undoing twice does nothing');
reset role;

-- ---------- what is gone since does not block ----------
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select lives_ok($$select pg_temp.remove('guest', '{a2}', 'confirmed')$$, 'a guest is removed again');
reset role;
delete from public.seating_tables where id = pg_temp.i('92');
delete from public.guest_groups where id = pg_temp.i('91');
select is(pg_temp.undo('a2', 'removed'), 'undone', 'and comes back though their table and group are gone');
select results_eq($$select seating_table_id, seat_index, email_source from public.guests where id = pg_temp.i('a2')$$, $$values (null::uuid, null::smallint, 'guest'::text)$$, 'with no chair, and the email still their own');

-- ---------- a change ----------
set local role authenticated;
update public.tasks set title = 'Renamed', status = 'done' where id = pg_temp.i('e1');
update public.guests set guest_group = 'Famille', email = 'new@example.test' where id = pg_temp.i('a2');
insert into public.guest_groups (id, wedding_id, name) values (pg_temp.i('93'), pg_temp.w(), 'Famille');
insert into public.guest_group_members (guest_id, group_id) values (pg_temp.i('a2'), pg_temp.i('93'));
insert into public.rsvps (guest_id, status) values (pg_temp.i('a1'), 'declined');
select is((select was || became from public.assistant_changes(pg_temp.w()) where action = 'changed' and kind = 'task'), '{"title": "Renamed", "status": "done"}'::jsonb, 'the assistant sees what it changed');
reset role;
select pg_temp.act_as('e2', null);
update public.tasks set note = 'Added by hand' where id = pg_temp.i('e1');
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is(pg_temp.undo('e1', 'changed') || pg_temp.undo('a2', 'changed'), 'undoneundone', 'and undoes it');
select results_eq($$select title, status, note from public.tasks where id = pg_temp.i('e1')$$, $$values ('Test one', 'todo', 'Added by hand')$$, 'leaving what someone wrote next to it');
select results_eq(
  $$select g.guest_group, g.email, g.email_source, (select count(*) from public.guest_group_members m where m.guest_id = g.id) from public.guests g where g.id = pg_temp.i('a2')$$,
  $$values (null::text, 'own@example.test', 'guest', 0::bigint)$$, 'the group and the email are as before');
select results_eq(
  $$select reason from public.undo_assistant_changes(pg_temp.w(), (select array_agg(activity_id) from public.assistant_changes(pg_temp.w()) where kind = 'reply'))$$,
  $$values (null::text)$$, 'a first reply too');
select is_empty($$select 1 from public.rsvps where guest_id = pg_temp.i('a1')$$, 'which leaves none');
update public.tasks set title = 'Again' where id = pg_temp.i('e1');
reset role;
select pg_temp.act_as('e2', null);
update public.tasks set title = 'By hand' where id = pg_temp.i('e1');
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
select is(pg_temp.undo('e1', 'changed'), 'changed_since', 'never over what someone wrote since');
select is((select title from public.tasks where id = pg_temp.i('e1')), 'By hand', 'which stays');

-- ---------- something added ----------
select is(pg_temp.undo('e1', 'added') || ' ' || pg_temp.undo('b2', 'added') || ' ' || pg_temp.undo('e2', 'added'), 'changed_since has_offers undone', 'an addition goes, unless someone built on it');

-- ---------- a vendor's offer ----------
set local role authenticated;
select lives_ok($$select public.assistant_add_offer(pg_temp.w(), null, ' fleurs & co ', '{"unit_price": 1200, "is_flat": true, "note": "By email"}', array[pg_temp.i('b1')])$$, 'an offer from a vendor known by name');
select lives_ok($$select public.assistant_add_offer(pg_temp.w(), null, 'New One', '{"unit_price": 120, "price_excl_tax": 100, "tax_rate": 20}', array[pg_temp.i('b1')])$$, 'and from a new one');
select results_eq(
  $$select s.name, q.unit_price, q.chosen_at is null and q.signed_at is null from public.budget_quotes q join public.budget_suppliers s on s.id = q.supplier_id where q.unit_price in (120, 1200) order by 2$$,
  $$values ('New One', 120.00, true), ('Fleurs & Co', 1200.00, true)$$, 'neither chosen nor signed');
select results_eq(
  $$select reason from public.undo_assistant_changes(pg_temp.w(), (select array_agg(activity_id) from public.assistant_changes(pg_temp.w()) where kind = 'offer'))$$,
  $$values (null::text), (null)$$, 'both can be undone');
select results_eq($$select name from public.budget_suppliers$$, $$values ('Fleurs & Co')$$, 'the vendor created for it goes along, the other stays');
reset role;

-- ---------- a signed offer, and time ----------
update public.budget_quotes set signed_at = now() where id = pg_temp.i('d1');
select is(pg_temp.remove('offer', '{d1}', 'confirmed') || ' ' || pg_temp.remove('budget_line', '{b2}', 'confirmed'), 'signed signed', 'a signed offer never goes, nor its line');
update union_private.assistant_changes set made_at = now() - interval '31 days';
select is(pg_temp.undo('b1', 'added') || (select count(*) from public.assistant_changes(pg_temp.w())), 'not_found0', 'after 30 days nothing can be undone');
set local role authenticated;
insert into public.tasks (wedding_id, title) values (pg_temp.w(), 'Later');
reset role;
select is((select count(*) from union_private.assistant_changes), 1::bigint, 'and what was kept is deleted');

-- Every day too, when no assistant writes any more.
set local role authenticated;
insert into public.tasks (wedding_id, title) values (pg_temp.w(), 'Expired');
reset role;
update union_private.assistant_changes c set made_at = now() - case when c.after ->> 'title' = 'Later' then interval '29 days' else interval '31 days' end;
set local role anon;
select lives_ok($$select public.keepalive_ping()$$, 'the daily job calls with the public key');
reset role;
select results_eq($$select after ->> 'title' from union_private.assistant_changes$$, $$values ('Later')$$, 'which deletes what is over 30 days old, and nothing else');

select * from finish();
rollback;
