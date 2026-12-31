begin;

-- An assistant says which room and bed, and where the couple sleep, all or
-- nothing; undoing follows the person, not their number (20270107100000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(31);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'rooms-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'rooms-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, default_locale) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'fr'),
  ('20000000-0000-0000-0000-0000000000e3', '10000000-0000-0000-0000-0000000000e3', 'Other', 'Couple', 'fr');

create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.i(p text) returns uuid language sql immutable as $$ select ('60000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function pg_temp.w() returns uuid language sql immutable as $$ select '20000000-0000-0000-0000-0000000000e1'::uuid $$;
create function pg_temp.lodge(p_guests text[], p_partners int[], p_place text, p_room text, p_bed text, p_own boolean default false) returns int language sql as $$
  select count(*)::int from public.assistant_set_stay(pg_temp.w(), array(select pg_temp.i(x) from unnest(p_guests) x), p_partners::smallint[], pg_temp.i(p_place), pg_temp.i(p_room), pg_temp.i(p_bed), p_own);
$$;
create function pg_temp.said(p_place uuid, p_room uuid, p_bed uuid, p_own boolean) returns text language sql immutable as $$
  select concat_ws(' ', coalesce(right(p_place::text, 2), '-'), coalesce(right(p_room::text, 2), '-'), coalesce(right(p_bed::text, 2), '-'), case when p_own then 'own' end);
$$;
create function pg_temp.spot(p text) returns text language sql security definer as $$
  select pg_temp.said(room_block_id, stay_room_id, stay_bed_id, own_lodging) from public.guests where id = pg_temp.i(p);
$$;
-- By name: the partner's number changes when the names are exchanged.
create function pg_temp.bed_of(p_name text) returns text language sql security definer as $$
  select pg_temp.said(c.room_block_id, c.stay_room_id, c.stay_bed_id, c.own_lodging) from public.couple_stays c join public.weddings w on w.id = c.wedding_id
  where w.id = pg_temp.w() and p_name = case c.partner when 1 then w.partner_one else w.partner_two end;
$$;
create function pg_temp.undo_couple(p_name text) returns text language sql security definer as $$
  select string_agg(coalesce(u.reason, 'undone'), ',') from public.undo_assistant_changes(pg_temp.w(), array[(
    select c.activity_id from union_private.assistant_changes c join public.activity_log l on l.id = c.activity_id
    where c.kind = 'couple_stay' and l.action_data ->> 'name' = p_name order by c.seq desc limit 1)]) u;
$$;
create function pg_temp.ask(p_method text, p_path text) returns void language plpgsql as $$
begin
  perform set_config('request.method', p_method, true), set_config('request.path', p_path, true);
  perform api_gate.check_request();
end;
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.guests, public.room_blocks, public.seating_plans, public.seating_tables, public.couple_seats to authenticated;

insert into public.room_blocks (id, wedding_id, name) values (pg_temp.i('a1'), pg_temp.w(), 'Bastide'), (pg_temp.i('a2'), pg_temp.w(), 'Inn'), (pg_temp.i('a9'), '20000000-0000-0000-0000-0000000000e3', 'Theirs');
insert into public.stay_rooms (id, wedding_id, room_block_id, name) values (pg_temp.i('b1'), pg_temp.w(), pg_temp.i('a1'), 'Blue'), (pg_temp.i('b2'), pg_temp.w(), pg_temp.i('a1'), 'Red');
insert into public.stay_beds (id, wedding_id, room_id, kind, sleeps) values (pg_temp.i('d1'), pg_temp.w(), pg_temp.i('b1'), 'double', 2), (pg_temp.i('d2'), pg_temp.w(), pg_temp.i('b2'), 'double', 2);
insert into public.guests (id, wedding_id, first_name) values (pg_temp.i('01'), pg_temp.w(), 'Claire'), (pg_temp.i('02'), pg_temp.w(), 'Laurent');

select ok(not has_function_privilege('anon', 'public.assistant_set_stay(uuid, uuid[], smallint[], uuid, uuid, uuid, boolean)', 'execute'), 'signed-out visitors house nobody');

-- ---------- what the gate lets through ----------
select pg_temp.act_as('e1', 'client-1');
set local role authenticated;
select lives_ok($$select pg_temp.ask('POST', '/rpc/assistant_set_stay')$$, 'an assistant may call it');
select throws_ok(format('select pg_temp.ask(%L, %L)', m, p), '42501', null, 'but not ' || m || ' ' || p)
from (values ('PATCH', '/couple_stays'), ('POST', '/couple_stays'), ('POST', '/rpc/save_stay_rooms'), ('PATCH', '/stay_beds')) a (m, p);

-- ---------- guests and one of the couple, in one call ----------
select is(pg_temp.lodge(array['01', '02'], array[1], 'a1', 'b1', 'd1'), 2, 'it says which guests are stored');
select is(pg_temp.spot('01'), 'a1 b1 d1', 'a guest has the place, the room and the bed');
select is(pg_temp.bed_of('Alex'), 'a1 b1 d1', 'and so does one of the couple, never housed before');
select is(pg_temp.bed_of('Sam'), null, 'the other is left alone');
select results_eq(
  $$select action, kind, name from public.assistant_changes(pg_temp.w()) where kind = 'couple_stay'$$,
  $$values ('changed', 'couple_stay', 'Alex')$$, 'it is logged under their name');
select is((select count(distinct batch)::int from public.assistant_changes(pg_temp.w())), 1, 'with the guests: one call');
select is(pg_temp.lodge(array['01'], '{}', 'a1', 'b1', null), 1, 'out of the bed');
select is(pg_temp.spot('01'), 'a1 b1 -', 'the room is kept');
select is(pg_temp.lodge(array['01'], '{}', 'a1', null, null), 1, 'out of the room');
select is(pg_temp.spot('01'), 'a1 - -', 'the place is kept');

-- ---------- all or nothing ----------
select throws_ok($$select pg_temp.lodge(array['01'], array[1, 2], 'a2', 'b1', null)$$, '23503', null, 'a room of another place is refused');
select throws_ok($$select pg_temp.lodge(array['01'], array[1, 2], 'a1', 'b1', 'd2')$$, '23503', null, 'so is a bed of another room');
select throws_ok($$select pg_temp.lodge(array['01'], '{}', 'a9', null, null)$$, '23503', 'stay_gone', 'and a place of another wedding');
select is(concat_ws(' / ', pg_temp.spot('01'), pg_temp.bed_of('Alex'), pg_temp.bed_of('Sam')), 'a1 - - / a1 b1 d1', 'nobody moved');

-- ---------- undone, whoever is first by then ----------
select is(pg_temp.lodge('{}', array[2], null, null, null, true), 0, 'Sam finds their own bed');
select pg_temp.act_as('e1', null);
select lives_ok($$select * from public.swap_partners(pg_temp.w())$$, 'their names are exchanged in Union');
select is(concat_ws(' / ', pg_temp.bed_of('Alex'), pg_temp.bed_of('Sam')), 'a1 b1 d1 / - - - own', 'each keeps their bed');
select is(pg_temp.undo_couple('Alex'), 'undone', 'what was done for Alex is undone');
select is(concat_ws(' / ', pg_temp.bed_of('Alex'), pg_temp.bed_of('Sam')), '- - - / - - - own', 'for Alex, not for who is first now');

-- ---------- never over what someone chose since ----------
select pg_temp.act_as('e1', 'client-1');
select is(pg_temp.lodge('{}', array[2], 'a1', null, null), 0, 'Alex, now second, has a place');
select pg_temp.act_as('e1', null);
-- As the Stays page saves it: without the id.
insert into public.couple_stays (wedding_id, partner, room_block_id, stay_room_id, stay_bed_id, own_lodging) values (pg_temp.w(), 2, pg_temp.i('a1'), pg_temp.i('b2'), pg_temp.i('d2'), false)
  on conflict (wedding_id, partner) do update set room_block_id = excluded.room_block_id, stay_room_id = excluded.stay_room_id, stay_bed_id = excluded.stay_bed_id, own_lodging = excluded.own_lodging;
select is(pg_temp.undo_couple('Alex'), 'changed_since', 'an organiser chose a room since');
select is(pg_temp.bed_of('Alex'), 'a1 b2 d2', 'their choice stays');

-- ---------- someone else ----------
select pg_temp.act_as('e3', 'client-3');
select throws_ok($$select pg_temp.lodge(array['01'], array[1], null, null, null, true)$$, '42501', 'Not allowed', 'an outsider''s assistant houses nobody here');
reset role;
select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
select throws_ok($$select pg_temp.lodge(array['01'], '{}', null, null, null, true)$$, '42501', null, 'nor does a signed-out visitor');
reset role;
select is(pg_temp.spot('01'), 'a1 - -', 'nothing moved');

select * from finish();
rollback;
