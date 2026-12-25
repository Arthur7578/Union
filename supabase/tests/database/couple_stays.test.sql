begin;

-- Where the couple sleeps, and what a bed can hold (20261230110000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(20);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000b1', 'couple-stays-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000b3', 'couple-stays-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000b3', '10000000-0000-0000-0000-0000000000b3', 'Kim', 'Lee');
insert into public.room_blocks (id, wedding_id, name) values
  ('40000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000b1', 'House'),
  ('40000000-0000-0000-0000-0000000000b2', '20000000-0000-0000-0000-0000000000b1', 'Inn'),
  ('40000000-0000-0000-0000-0000000000b3', '20000000-0000-0000-0000-0000000000b3', 'Elsewhere');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.weddings, public.room_blocks to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.sleeps_in(p int) returns text language sql as $$
  select concat_ws('/', coalesce(right(room_block_id::text, 2), '-'), coalesce(right(stay_room_id::text, 2), '-'), coalesce(right(stay_bed_id::text, 2), '-'), own_lodging::text)
    from public.couple_stays where wedding_id = '20000000-0000-0000-0000-0000000000b1' and partner = p;
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('b1');
set local role authenticated;
select public.save_stay_rooms('40000000-0000-0000-0000-0000000000b1', '[
  {"id": "60000000-0000-0000-0000-0000000000f1", "name": "Blue", "beds": [
    {"id": "70000000-0000-0000-0000-0000000000e1", "kind": "double", "sleeps": 2},
    {"id": "70000000-0000-0000-0000-0000000000e2", "kind": "double", "sleeps": 1},
    {"id": "70000000-0000-0000-0000-0000000000e3", "kind": "single", "sleeps": 1},
    {"id": "70000000-0000-0000-0000-0000000000e4", "kind": "bunk", "sleeps": 3}]}]');
select is((select count(*)::int from public.stay_beds), 4, 'a double bed sleeps one or two');
select throws_ok($$update public.stay_beds set sleeps = 2 where kind = 'single'$$, '23514', null, 'a single bed sleeps one');
select throws_ok($$update public.stay_beds set sleeps = 3 where kind = 'double'$$, '23514', null, 'a double bed never three');

select lives_ok($$insert into public.couple_stays (wedding_id, partner, room_block_id, stay_room_id, stay_bed_id) values
  ('20000000-0000-0000-0000-0000000000b1', 1, '40000000-0000-0000-0000-0000000000b1', '60000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-0000000000e1'),
  ('20000000-0000-0000-0000-0000000000b1', 2, null, null, null)$$, 'the team houses the couple');
select throws_ok($$update public.couple_stays set own_lodging = true where partner = 1$$, '23514', null, 'a place or their own bed, never both');
select throws_ok($$update public.couple_stays set room_block_id = '40000000-0000-0000-0000-0000000000b3' where partner = 2$$, '23503', null, 'not a place of another wedding');
select throws_ok($$update public.couple_stays set room_block_id = '40000000-0000-0000-0000-0000000000b2', stay_room_id = '60000000-0000-0000-0000-0000000000f1' where partner = 2$$, '23503', null, 'nor a room of another place');
update public.couple_stays set own_lodging = true where partner = 2;

-- ---------- the partners exchange their places ----------
update public.weddings set partner_one = 'Sam', partner_two = 'Alex' where id = '20000000-0000-0000-0000-0000000000b1';
select is(pg_temp.sleeps_in(2), 'b1/f1/e1/false', 'Alex, now second, keeps their bed');
select is(pg_temp.sleeps_in(1), '-/-/-/true', 'and Sam, now first, theirs');
update public.weddings set partner_one = 'Samuel' where id = '20000000-0000-0000-0000-0000000000b1';
select is(pg_temp.sleeps_in(1), '-/-/-/true', 'correcting a name moves nobody');

-- ---------- a bed is never someone else's ----------
update public.couple_stays set room_block_id = '40000000-0000-0000-0000-0000000000b2' where partner = 2;
select is(pg_temp.sleeps_in(2), 'b2/-/-/false', 'changing place leaves the room and the bed');
update public.couple_stays set room_block_id = '40000000-0000-0000-0000-0000000000b1', stay_room_id = '60000000-0000-0000-0000-0000000000f1', stay_bed_id = '70000000-0000-0000-0000-0000000000e1' where partner = 2;

-- ---------- nobody else ----------
select pg_temp.act_as('b3');
select is_empty($$select partner from public.couple_stays$$, 'an outsider sees nothing');
select throws_ok($$insert into public.couple_stays (wedding_id, partner) values ('20000000-0000-0000-0000-0000000000b1', 1)$$, '42501', null, 'and cannot write it');
update public.couple_stays set own_lodging = true, room_block_id = null;
reset role;
select is(pg_temp.sleeps_in(2), 'b1/f1/e1/false', 'nor change it');
set local role anon;
select throws_ok($$select partner from public.couple_stays$$, '42501', null, 'a signed-out visitor cannot read it');
reset role;

-- ---------- deleting ----------
delete from public.stay_beds where id = '70000000-0000-0000-0000-0000000000e1';
select is(pg_temp.sleeps_in(2), 'b1/f1/-/false', 'without the bed, they keep the room');
delete from public.stay_rooms where id = '60000000-0000-0000-0000-0000000000f1';
select is(pg_temp.sleeps_in(2), 'b1/-/-/false', 'without the room, the place');
delete from public.room_blocks where id = '40000000-0000-0000-0000-0000000000b1';
select is(pg_temp.sleeps_in(2), '-/-/-/false', 'without the place, they are to house again');
select ok(not has_function_privilege('authenticated', 'public._couple_stays_follow_names()', 'execute'), 'the trigger function is closed to clients');
select lives_ok($$delete from public.weddings where id = '20000000-0000-0000-0000-0000000000b1'$$, 'deleting the wedding takes it all');

select * from finish();
rollback;
