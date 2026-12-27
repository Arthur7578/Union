begin;

-- Stays (20261225090000): a place counts people, a guest has a place or finds
-- their own bed, a merge keeps that whole, and only the wedding's team can
-- read or change it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(15);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'stay-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'stay-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam');
insert into public.room_blocks (id, wedding_id, name) values
  ('40000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Inn');
insert into public.guests (id, wedding_id, first_name, room_block_id, own_lodging) values
  ('30000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Ada', '40000000-0000-0000-0000-0000000000e1', false),
  ('30000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', 'Bo', null, true),
  ('30000000-0000-0000-0000-0000000000e3', '20000000-0000-0000-0000-0000000000e1', 'Bo', '40000000-0000-0000-0000-0000000000e1', false),
  ('30000000-0000-0000-0000-0000000000e4', '20000000-0000-0000-0000-0000000000e1', 'Cy', null, false),
  ('30000000-0000-0000-0000-0000000000e5', '20000000-0000-0000-0000-0000000000e1', 'Cy', null, true),
  ('30000000-0000-0000-0000-0000000000e6', '20000000-0000-0000-0000-0000000000e1', 'Ada', null, true);

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.weddings, public.room_blocks to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select is((select capacity_people from public.room_blocks where id = '40000000-0000-0000-0000-0000000000e1'), null, 'a place has no capacity until the couple says');

select pg_temp.act_as('e1');
set local role authenticated;
select lives_ok($$update public.room_blocks set capacity_people = 12 where id = '40000000-0000-0000-0000-0000000000e1'$$, 'the owner says how many people it sleeps');
select is((select capacity_people from public.room_blocks where id = '40000000-0000-0000-0000-0000000000e1'), 12, 'and it is kept');
select throws_ok($$update public.room_blocks set capacity_people = -1$$, '23514', null, 'a negative capacity is refused');
select throws_ok(
  $$update public.guests set own_lodging = true where id = '30000000-0000-0000-0000-0000000000e1'$$,
  '23514', null, 'a guest with a place cannot also find their own bed');
select lives_ok(
  $$update public.guests set own_lodging = true, room_block_id = null where id = '30000000-0000-0000-0000-0000000000e1'$$,
  'the owner moves them from one to the other');
select lives_ok(
  $$update public.guests set own_lodging = false, room_block_id = '40000000-0000-0000-0000-0000000000e1' where id = '30000000-0000-0000-0000-0000000000e1'$$,
  'and back');

reset role;
select public._merge_guests('30000000-0000-0000-0000-0000000000e3', '30000000-0000-0000-0000-0000000000e2');
select results_eq(
  $$select room_block_id, own_lodging from public.guests where id = '30000000-0000-0000-0000-0000000000e2'$$,
  $$values (null::uuid, true)$$, 'a merge keeps the own bed of the kept guest over a place');
select public._merge_guests('30000000-0000-0000-0000-0000000000e5', '30000000-0000-0000-0000-0000000000e4');
select results_eq(
  $$select room_block_id, own_lodging from public.guests where id = '30000000-0000-0000-0000-0000000000e4'$$,
  $$values (null::uuid, true)$$, 'and fills it when the kept guest says nothing');
select public._merge_guests('30000000-0000-0000-0000-0000000000e6', '30000000-0000-0000-0000-0000000000e1');
select results_eq(
  $$select room_block_id, own_lodging from public.guests where id = '30000000-0000-0000-0000-0000000000e1'$$,
  $$values ('40000000-0000-0000-0000-0000000000e1'::uuid, false)$$, 'and keeps the place of the kept guest over an own bed');
select ok(not has_function_privilege('authenticated', 'public._merge_guests(uuid, uuid)', 'execute'), 'the merge helper stays closed to clients');

select pg_temp.act_as('e3');
set local role authenticated;
update public.room_blocks set capacity_people = 1;
update public.guests set own_lodging = true, room_block_id = null;
select is_empty($$select capacity_people from public.room_blocks$$, 'an outsider sees no place');

reset role;
select is((select capacity_people from public.room_blocks where id = '40000000-0000-0000-0000-0000000000e1'), 12, 'and changed no place');
select is((select own_lodging from public.guests where id = '30000000-0000-0000-0000-0000000000e1'), false, 'nor any guest');

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select own_lodging from public.guests$$, '42501', null, 'a signed-out visitor cannot read it');

reset role;
select * from finish();
rollback;
