begin;

-- Seating plan with chairs (20261222120000): save_seating_plan writes a change
-- at once, refuses a stale or impossible one, and the plan stays inside the
-- wedding's team.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(24);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000b1', 'seating-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000b2', 'seating-co@example.test'),
  ('10000000-0000-0000-0000-0000000000b3', 'seating-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000b3', '10000000-0000-0000-0000-0000000000b3', 'Other', 'Couple');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000b1', 'seating-co@example.test', '10000000-0000-0000-0000-0000000000b2', 'active', now());
insert into public.guests (id, wedding_id, first_name) values
  ('30000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000b1', 'Ana'),
  ('30000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b1', 'Ben'),
  ('30000000-0000-0000-0000-0000000000b3', '20000000-0000-0000-0000-0000000000b3', 'Guest of B');
insert into public.seating_tables (id, wedding_id, name) values
  ('50000000-0000-0000-0000-0000000000b3', '20000000-0000-0000-0000-0000000000b3', 'Table of B');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.seating_tables, public.weddings to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.tables(p_cap int) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', '50000000-0000-0000-0000-0000000000b1', 'name', 'Olive', 'shape', 'round', 'capacity', p_cap,
      'ends', false, 'one_side', false, 'is_head', false, 'x_pct', 20, 'y_pct', 30, 'rotation', 0, 'note', ' ', 'sort_order', 0),
    jsonb_build_object('id', '50000000-0000-0000-0000-0000000000b2', 'name', 'Couple', 'shape', 'rect', 'capacity', 4,
      'ends', true, 'one_side', true, 'is_head', true, 'x_pct', 50, 'y_pct', 10, 'rotation', 90, 'note', 'Near the window', 'sort_order', 1));
$$;
create function pg_temp.seat(p_guest text, p_table text, p_seat int) returns jsonb language sql as $$
  select jsonb_build_object('id', '30000000-0000-0000-0000-0000000000' || p_guest,
    'table', '50000000-0000-0000-0000-0000000000' || p_table, 'seat', p_seat, 'locked', false);
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- the owner ----------
select pg_temp.act_as('b1');
set local role authenticated;

select is(
  public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 0, jsonb_build_object(
    'max_per_table', 10,
    'tables', pg_temp.tables(8),
    'guests', jsonb_build_array(pg_temp.seat('b1', 'b1', 0), pg_temp.seat('b2', 'b1', 1)),
    'couple', '[{"partner": 1, "table": "50000000-0000-0000-0000-0000000000b2", "seat": 1, "locked": true}]'::jsonb,
    'wishes', '[{"a": "30000000-0000-0000-0000-0000000000b2", "b": "30000000-0000-0000-0000-0000000000b1", "kind": "apart"}]'::jsonb,
    'elements', '[{"id": "60000000-0000-0000-0000-0000000000b1", "kind": "dance", "x_pct": 50, "y_pct": 50, "rotation": 0}]'::jsonb)),
  1, 'the owner saves a first plan');
select is(
  (select array_agg(seat_index::int order by first_name) from public.guests where wedding_id = '20000000-0000-0000-0000-0000000000b1'),
  array[0, 1], 'each guest has their chair');
select is((select max_per_table::int from public.seating_plans where wedding_id = '20000000-0000-0000-0000-0000000000b1'), 10, 'the most people per table is kept');
select is((select note from public.seating_tables where id = '50000000-0000-0000-0000-0000000000b1'), null, 'a blank note is no note');
select is((select count(*)::int from public.seating_wishes), 1, 'a wish is stored whichever guest was picked first');
select is((select count(*)::int from public.couple_seats), 1, 'one of the couple has a seat without being a guest');

select lives_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 1, jsonb_build_object(
      'tables', pg_temp.tables(8), 'guests', jsonb_build_array(pg_temp.seat('b1', 'b1', 1), pg_temp.seat('b2', 'b1', 0))))$$,
  'two guests swap chairs in one save');
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 1, '{}')$$,
  'PT409', 'seating_plan_changed', 'a save based on an older plan is refused');
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 2, jsonb_build_object(
      'tables', pg_temp.tables(8), 'guests', jsonb_build_array(pg_temp.seat('b1', 'b1', 8))))$$,
  '23514', null, 'a chair the table does not have is refused');
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 2, jsonb_build_object(
      'tables', pg_temp.tables(8), 'guests', jsonb_build_array(pg_temp.seat('b1', 'b1', 0))))$$,
  '23505', null, 'two guests on one chair are refused');
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 2, jsonb_build_object(
      'tables', pg_temp.tables(8), 'guests', jsonb_build_array(pg_temp.seat('b1', 'b2', 1)),
      'couple', '[{"partner": 1, "table": "50000000-0000-0000-0000-0000000000b2", "seat": 1}]'::jsonb))$$,
  '23514', null, 'a guest cannot take the chair of one of the couple');
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 2, jsonb_build_object(
      'guests', jsonb_build_array(pg_temp.seat('b1', 'b3', 0))))$$,
  '23514', null, 'a table of another wedding is refused');
select throws_ok(
  $$insert into public.seating_wishes (wedding_id, guest_a, guest_b, kind) values
    ('20000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-0000000000b3', 'near')$$,
  '42501', null, 'a wish about another wedding''s guest is refused');

select lives_ok(
  $$update public.weddings set ceremony_chairs_per_side = 7 where id = '20000000-0000-0000-0000-0000000000b1'$$,
  'the owner sets the chairs per row of the ceremony');
select throws_ok(
  $$update public.weddings set ceremony_chairs_per_side = 0 where id = '20000000-0000-0000-0000-0000000000b1'$$,
  '23514', null, 'a row without chairs is refused');

-- What the guest record does: change the table, say nothing of the chair.
update public.guests set seating_table_id = '50000000-0000-0000-0000-0000000000b2' where id = '30000000-0000-0000-0000-0000000000b1';
select is((select seat_index from public.guests where id = '30000000-0000-0000-0000-0000000000b1'), null, 'changing the table alone frees the chair');

select lives_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 2, jsonb_build_object(
      'tables', jsonb_build_array(pg_temp.tables(8) -> 1), 'tables_deleted', '["50000000-0000-0000-0000-0000000000b1"]'::jsonb))$$,
  'deleting a table is part of a save');
select ok(
  (select seating_table_id is null and seat_index is null from public.guests where id = '30000000-0000-0000-0000-0000000000b2'),
  'its guests lose their table and their chair');

-- ---------- a co-organiser ----------
reset role;
select pg_temp.act_as('b2');
set local role authenticated;
select is(
  public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 3, jsonb_build_object(
    'tables', jsonb_build_array(pg_temp.tables(8) -> 1),
    'wishes', '[{"a": "30000000-0000-0000-0000-0000000000b1", "b": "30000000-0000-0000-0000-0000000000b2", "kind": "near"}]'::jsonb)),
  4, 'an active co-organiser saves the plan');

-- ---------- someone else ----------
reset role;
select pg_temp.act_as('b3');
set local role authenticated;
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 4, '{}')$$,
  '42501', null, 'an outsider cannot save the plan');
select is_empty(
  $$select 1 from public.seating_wishes union all select 1 from public.couple_seats
    union all select 1 from public.seating_elements union all select 1 from public.seating_plans$$,
  'an outsider reads nothing of the plan');

-- ---------- signed out ----------
reset role;
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok(
  $$select public.save_seating_plan('20000000-0000-0000-0000-0000000000b1', 4, '{}')$$,
  '42501', null, 'a signed-out visitor cannot call it');
select throws_ok($$select 1 from public.seating_wishes$$, '42501', null, 'a signed-out visitor cannot read wishes');

reset role;
select is((select count(*)::int from public.seating_wishes), 1, 'the wish is still there after the refused attempts');

select * from finish();
rollback;
