begin;

-- Rooms and beds of a place (20261230100000): the wedding's team writes them
-- in one go, a guest never keeps a bed that is not theirs, a merge carries the
-- bed over, and nobody else can read or change any of it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(42);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000b1', 'beds-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000b3', 'beds-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000b3', '10000000-0000-0000-0000-0000000000b3', 'Kim', 'Lee');
insert into public.room_blocks (id, wedding_id, name, capacity_people) values
  ('40000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000b1', 'House', 9),
  ('40000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b1', 'Inn', null),
  ('40000000-0000-0000-0000-0000000000b3', '20000000-0000-0000-0000-0000000000b3', 'Elsewhere', null);
-- a1-a4 sleep somewhere; the others are pairs to merge.
insert into public.guests (id, wedding_id, first_name, room_block_id, own_lodging, invite_token) values
  ('30000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000b1', 'Ada', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000a2', '20000000-0000-0000-0000-0000000000b1', 'Bo', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000a3', '20000000-0000-0000-0000-0000000000b1', 'Cy', null, false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000a4', '20000000-0000-0000-0000-0000000000b1', 'Di', '40000000-0000-0000-0000-0000000000b2', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000b1', 'Source 1', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000b1', 'No place', null, false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-0000000000b1', 'Source 2', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000b1', 'Same place, no room', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000c3', '20000000-0000-0000-0000-0000000000b1', 'Source 3', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000b1', 'Another place', '40000000-0000-0000-0000-0000000000b2', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000c4', '20000000-0000-0000-0000-0000000000b1', 'Source 4', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000d4', '20000000-0000-0000-0000-0000000000b1', 'Own bed', null, true, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000c5', '20000000-0000-0000-0000-0000000000b1', 'Source 5', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000d5', '20000000-0000-0000-0000-0000000000b1', 'Another room', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid()),
  ('30000000-0000-0000-0000-0000000000c6', '20000000-0000-0000-0000-0000000000b1', 'Source 6', '40000000-0000-0000-0000-0000000000b1', false, '50000000-0000-0000-0000-0000000000c6'),
  ('30000000-0000-0000-0000-0000000000d6', '20000000-0000-0000-0000-0000000000b1', 'Same room, no bed', '40000000-0000-0000-0000-0000000000b1', false, gen_random_uuid());

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.weddings, public.room_blocks to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.sleeps_in(p text) returns text language sql as $$
  select concat_ws('/', coalesce(right(room_block_id::text, 2), '-'), coalesce(right(stay_room_id::text, 2), '-'), coalesce(right(stay_bed_id::text, 2), '-'))
    from public.guests where id = ('30000000-0000-0000-0000-0000000000' || p)::uuid;
$$;
-- The code and message a statement is refused with, null when it goes through.
create function pg_temp.refusal(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlstate || ' ' || sqlerrm;
end;
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- the team writes rooms and beds ----------
select pg_temp.act_as('b1');
set local role authenticated;
select lives_ok($$select public.save_stay_rooms('40000000-0000-0000-0000-0000000000b1', '[
  {"id": "60000000-0000-0000-0000-0000000000f1", "name": " Blue room ", "note": "", "sort_order": 1, "beds": [
    {"id": "70000000-0000-0000-0000-0000000000e1", "kind": "double", "sleeps": 2},
    {"id": "70000000-0000-0000-0000-0000000000e2", "kind": "single", "sleeps": 1}]},
  {"id": "60000000-0000-0000-0000-0000000000f2", "name": "Attic", "note": "Steep stairs", "sort_order": 2}
]')$$, 'the owner adds two rooms at once');
select results_eq(
  $$select name, note from public.stay_rooms order by sort_order$$,
  $$values ('Blue room', null), ('Attic', 'Steep stairs')$$, 'names are trimmed, an empty note is no note');
select results_eq(
  $$select kind, sleeps from public.stay_beds order by sort_order$$,
  $$values ('double', 2), ('single', 1)$$, 'and the beds, in order; a room can have none');
select is((select capacity_people from public.room_blocks where id = '40000000-0000-0000-0000-0000000000b1'), 9, 'the capacity typed before is left as it was');

select lives_ok($$update public.guests set stay_room_id = '60000000-0000-0000-0000-0000000000f1', stay_bed_id = '70000000-0000-0000-0000-0000000000e1'
  where id in ('30000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a2')$$, 'guests of the house get a room and a bed');
select lives_ok($$select public.save_stay_rooms('40000000-0000-0000-0000-0000000000b1', '[
  {"id": "60000000-0000-0000-0000-0000000000f1", "name": "Blue", "sort_order": 1, "beds": [
    {"id": "70000000-0000-0000-0000-0000000000e1", "kind": "sofa_bed", "sleeps": 2},
    {"id": "70000000-0000-0000-0000-0000000000e3", "kind": "cot", "sleeps": 1}]}
]')$$, 'a room is changed with its beds');
select results_eq(
  $$select right(id::text, 2), kind from public.stay_beds order by sort_order$$,
  $$values ('e1', 'sofa_bed'), ('e3', 'cot')$$, 'a kept bed keeps its id, a removed one goes');
select is(pg_temp.sleeps_in('a1'), 'b1/f1/e1', 'and its people');
select is((select count(*)::int from public.stay_rooms), 2, 'a room not mentioned is left alone');

-- ---------- a bed is never someone else's ----------
select throws_ok($$update public.guests set stay_room_id = '60000000-0000-0000-0000-0000000000f1' where id = '30000000-0000-0000-0000-0000000000a4'$$,
  '23503', null, 'a guest of the inn cannot get a room of the house');
select throws_ok($$update public.guests set stay_bed_id = '70000000-0000-0000-0000-0000000000e3', stay_room_id = '60000000-0000-0000-0000-0000000000f2' where id = '30000000-0000-0000-0000-0000000000a2'$$,
  '23503', null, 'nor a bed of another room');
select throws_ok($$insert into public.guests (wedding_id, first_name, stay_room_id) values ('20000000-0000-0000-0000-0000000000b1', 'X', '60000000-0000-0000-0000-0000000000f1')$$,
  '23514', null, 'nor a room without a place');
update public.guests set stay_room_id = '60000000-0000-0000-0000-0000000000f2' where id = '30000000-0000-0000-0000-0000000000a2';
select is(pg_temp.sleeps_in('a2'), 'b1/f2/-', 'changing room leaves the bed');
update public.guests set room_block_id = '40000000-0000-0000-0000-0000000000b2' where id = '30000000-0000-0000-0000-0000000000a1';
select is(pg_temp.sleeps_in('a1'), 'b2/-/-', 'changing place leaves the room and the bed');
update public.guests set room_block_id = '40000000-0000-0000-0000-0000000000b1', stay_room_id = '60000000-0000-0000-0000-0000000000f1', stay_bed_id = '70000000-0000-0000-0000-0000000000e1' where id = '30000000-0000-0000-0000-0000000000a3';
select is(pg_temp.sleeps_in('a3'), 'b1/f1/e1', 'a place, a room and a bed can be given at once');
update public.guests set room_block_id = null, own_lodging = true where id = '30000000-0000-0000-0000-0000000000a3';
select is(pg_temp.sleeps_in('a3'), '-/-/-', 'finding their own bed leaves everything');

-- ---------- merging two guests ----------
update public.guests set stay_room_id = '60000000-0000-0000-0000-0000000000f1', stay_bed_id = '70000000-0000-0000-0000-0000000000e3'
  where first_name like 'Source%';
update public.guests set stay_room_id = '60000000-0000-0000-0000-0000000000f2' where id = '30000000-0000-0000-0000-0000000000d5';
update public.guests set stay_room_id = '60000000-0000-0000-0000-0000000000f1' where id = '30000000-0000-0000-0000-0000000000d6';
select lives_ok(format('select public.owner_merge_guests(%L, %L)', '30000000-0000-0000-0000-0000000000c' || n, '30000000-0000-0000-0000-0000000000d' || n), 'merge ' || n)
  from generate_series(1, 5) n;
select is(pg_temp.sleeps_in('d1'), 'b1/f1/e3', 'a guest with no place takes the other''s bed');
select is(pg_temp.sleeps_in('d2'), 'b1/f1/e3', 'so does one of the same place without a room');
select is(pg_temp.sleeps_in('d3'), 'b2/-/-', 'one who sleeps elsewhere stays there');
select is(pg_temp.sleeps_in('d4'), '-/-/-', 'one who finds their own bed too');
select is(pg_temp.sleeps_in('d5'), 'b1/f2/-', 'and one who has another room');
reset role;
select lives_ok($$select public.rsvp_merge_into('50000000-0000-0000-0000-0000000000c6', '30000000-0000-0000-0000-0000000000d6')$$, 'a guest merges through their own link');
select is(pg_temp.sleeps_in('d6'), 'b1/f1/e3', 'and one in the same room takes the bed');

-- ---------- nobody else ----------
create temp table room_before as
  select name, room_block_id, wedding_id from public.stay_rooms where id = '60000000-0000-0000-0000-0000000000f1';
select pg_temp.act_as('b3');
set local role authenticated;
select is_empty($$select id from public.stay_rooms$$, 'an outsider sees no room');
select is_empty($$select id from public.stay_beds$$, 'nor any bed');
select throws_ok($$select public.save_stay_rooms('40000000-0000-0000-0000-0000000000b1', '[{"id": "60000000-0000-0000-0000-0000000000f9", "name": "Mine"}]')$$,
  '23503', 'stay_gone', 'and cannot add one');
select throws_ok($$insert into public.stay_rooms (wedding_id, room_block_id, name) values ('20000000-0000-0000-0000-0000000000b3', '40000000-0000-0000-0000-0000000000b1', 'X')$$,
  '23503', null, 'nor hang one of theirs on someone else''s place');
select throws_ok($$insert into public.stay_rooms (wedding_id, room_block_id, name) values ('20000000-0000-0000-0000-0000000000b1', '40000000-0000-0000-0000-0000000000b1', 'X')$$,
  '42501', null, 'nor write into the other wedding');
-- Which refusal comes first depends on Postgres: since 16.16 and 17.12
-- (CVE-2026-120154) the policies are checked before the function's own rule.
select matches(
  pg_temp.refusal($$select public.save_stay_rooms('40000000-0000-0000-0000-0000000000b3', '[{"id": "60000000-0000-0000-0000-0000000000f1", "name": "Taken"}]')$$),
  '^(23503 stay_room_elsewhere$|42501 .*row-level security policy)', 'nor take over a room by its id');

reset role;
select results_eq(
  $$select name, room_block_id, wedding_id from public.stay_rooms where id = '60000000-0000-0000-0000-0000000000f1'$$,
  'select name, room_block_id, wedding_id from room_before', 'the room they tried to take has not changed');
select ok(not has_function_privilege('authenticated', 'public._merge_guest_bed(uuid, uuid)', 'execute'), 'the merge helper is closed to clients');
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select id from public.stay_beds$$, '42501', null, 'a signed-out visitor cannot read beds');
select throws_ok($$select public.save_stay_rooms('40000000-0000-0000-0000-0000000000b1', '[]')$$, '42501', null, 'nor write them');

-- ---------- deleting ----------
reset role;
select pg_temp.act_as('b1');
set local role authenticated;
delete from public.stay_beds where id = '70000000-0000-0000-0000-0000000000e3';
select is(pg_temp.sleeps_in('d1'), 'b1/f1/-', 'without its bed, a guest keeps the room');
delete from public.stay_rooms where id = '60000000-0000-0000-0000-0000000000f1';
select is(pg_temp.sleeps_in('d1'), 'b1/-/-', 'without the room, they are still in the house');
select is(pg_temp.sleeps_in('d5'), 'b1/f2/-', 'the other room is untouched');
delete from public.room_blocks where id = '40000000-0000-0000-0000-0000000000b1';
select is(pg_temp.sleeps_in('d5'), '-/-/-', 'without the place, nothing is left');

reset role;
select * from finish();
rollback;
