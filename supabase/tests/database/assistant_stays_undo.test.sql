begin;

-- An assistant says where a guest sleeps, and it can be undone, never over
-- what an organiser chose since (20270106100000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'stays-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'stays-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, default_locale) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'fr');

create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.i(p text) returns uuid language sql immutable as $$ select ('60000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function pg_temp.w() returns uuid language sql immutable as $$ select '20000000-0000-0000-0000-0000000000e1'::uuid $$;
-- As set_stay writes: the four columns together, for everyone at once.
create function pg_temp.lodge(p text[], p_place text, p_own boolean) returns void language sql as $$
  update public.guests set room_block_id = pg_temp.i(p_place), stay_room_id = null, stay_bed_id = null, own_lodging = p_own
  where id in (select pg_temp.i(x) from unnest(p) x);
$$;
create function pg_temp.spot(p text) returns text language sql security definer as $$
  select concat_ws(' ', coalesce(right(room_block_id::text, 2), '-'), coalesce(right(stay_room_id::text, 2), '-'), coalesce(right(stay_bed_id::text, 2), '-'), case when own_lodging then 'own' end)
  from public.guests where id = pg_temp.i(p);
$$;
create function pg_temp.line(p text) returns uuid language sql security definer as $$
  select activity_id from union_private.assistant_changes where row_id = pg_temp.i(p) order by seq desc limit 1;
$$;
create function pg_temp.undo(p text) returns text language sql as $$
  select string_agg(coalesce(reason, 'undone'), ',') from public.undo_assistant_changes(pg_temp.w(), array[pg_temp.line(p)]);
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.guests to authenticated;

insert into public.room_blocks (id, wedding_id, name) values (pg_temp.i('a1'), pg_temp.w(), 'Bastide'), (pg_temp.i('a2'), pg_temp.w(), 'Inn');
insert into public.stay_rooms (id, wedding_id, room_block_id, name) values (pg_temp.i('b1'), pg_temp.w(), pg_temp.i('a1'), 'Blue'), (pg_temp.i('b2'), pg_temp.w(), pg_temp.i('a2'), 'Red');
insert into public.stay_beds (id, wedding_id, room_id, kind, sleeps) values (pg_temp.i('d1'), pg_temp.w(), pg_temp.i('b1'), 'double', 2), (pg_temp.i('d2'), pg_temp.w(), pg_temp.i('b2'), 'double', 2);
insert into public.guests (id, wedding_id, first_name, room_block_id, stay_room_id, stay_bed_id) values
  (pg_temp.i('01'), pg_temp.w(), 'Claire', pg_temp.i('a1'), pg_temp.i('b1'), pg_temp.i('d1')),
  (pg_temp.i('02'), pg_temp.w(), 'Laurent', null, null, null),
  (pg_temp.i('03'), pg_temp.w(), 'Paul', null, null, null),
  (pg_temp.i('04'), pg_temp.w(), 'Zoe', null, null, null);

select ok(not has_function_privilege('anon', 'public.undo_assistant_changes(uuid, uuid[])', 'execute'), 'signed-out visitors cannot undo');

set local role authenticated;

-- ---------- their own bed: nothing of the place is left, then all is back ----------
select pg_temp.act_as('e1', 'client-1');
select pg_temp.lodge(array['01', '02'], null, true);
select is(pg_temp.spot('01'), '- - - own', 'who finds their own bed keeps no place, room or bed');
select is(pg_temp.spot('02'), '- - - own', 'the rest of the household goes along');
select is((select count(distinct batch)::int from public.assistant_changes(pg_temp.w())), 1, 'one call, undone together');
select is(pg_temp.undo('01'), 'undone', 'the assistant undoes it');
select is(pg_temp.spot('01'), 'a1 b1 d1', 'the place, the room and the bed are back');

-- ---------- an organiser chose a room and a bed since ----------
select pg_temp.lodge(array['03', '04'], 'a2', false);
select pg_temp.act_as('e1', null);
update public.guests set stay_room_id = pg_temp.i('b2'), stay_bed_id = pg_temp.i('d2') where id = pg_temp.i('03');
select is(pg_temp.undo('03'), 'changed_since', 'a room chosen since is not lost');
select is(pg_temp.spot('03'), 'a2 b2 d2', 'the organiser''s choice stays');
select is(pg_temp.undo('04'), 'undone', 'nobody touched the other one: it goes back');
select is(pg_temp.spot('04'), '- - -', 'to house again');

-- ---------- housed elsewhere since ----------
update public.guests set own_lodging = false, room_block_id = pg_temp.i('a2') where id = pg_temp.i('02');
select is(pg_temp.undo('02'), 'changed_since', 'housed by an organiser since');
select is(pg_temp.spot('02'), 'a2 - -', 'where they stay');

-- ---------- something else about them changed: the lodging is not concerned ----------
select pg_temp.act_as('e1', 'client-1');
update public.guests set notes = 'By phone' where id = pg_temp.i('04');
select pg_temp.act_as('e1', null);
update public.guests set own_lodging = true where id = pg_temp.i('04');
select is(pg_temp.undo('04'), 'undone', 'a note is undone whatever became of the bed');
select is(pg_temp.spot('04'), '- - - own', 'which is left alone');

-- ---------- someone else ----------
select pg_temp.act_as('e3', null);
select throws_ok($$select * from public.undo_assistant_changes(pg_temp.w(), array[gen_random_uuid()])$$, '42501', 'Not allowed', 'an outsider undoes nothing');
select pg_temp.act_as('e3', 'client-3');
select pg_temp.lodge(array['01'], null, true);
select is(pg_temp.spot('01'), 'a1 b1 d1', 'nor houses anyone');

select * from finish();
rollback;
