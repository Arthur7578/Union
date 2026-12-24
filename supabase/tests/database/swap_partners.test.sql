begin;

-- The order of the couple's first names (20261226090000): swapping it moves
-- everything attached to each partner with them, for the wedding's team only.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'swap-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'swap-helper@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'swap-outsider@example.test');
update public.profiles set full_name = null where id = '10000000-0000-0000-0000-0000000000e1';
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000e3', '10000000-0000-0000-0000-0000000000e3', 'Kim', 'Lou');
insert into public.wedding_collaborators (wedding_id, email, user_id, status) values
  ('20000000-0000-0000-0000-0000000000e1', 'swap-helper@example.test', '10000000-0000-0000-0000-0000000000e2', 'active');
insert into public.guests (id, wedding_id, first_name, couple_tie, couple_tie_to) values
  ('30000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Ada', 'parent', 'one'),
  ('30000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', 'Bo', 'sibling', 'two'),
  ('30000000-0000-0000-0000-0000000000e3', '20000000-0000-0000-0000-0000000000e1', 'Cy', 'child', 'both'),
  ('30000000-0000-0000-0000-0000000000e4', '20000000-0000-0000-0000-0000000000e1', 'Di', null, null),
  ('30000000-0000-0000-0000-0000000000e5', '20000000-0000-0000-0000-0000000000e3', 'Ed', 'parent', 'one');
insert into public.seating_tables (id, wedding_id, name, capacity) values
  ('40000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Head', 6);
insert into public.couple_seats (wedding_id, partner, seating_table_id, seat_index, seat_locked) values
  ('20000000-0000-0000-0000-0000000000e1', 1, '40000000-0000-0000-0000-0000000000e1', 2, true),
  ('20000000-0000-0000-0000-0000000000e1', 2, '40000000-0000-0000-0000-0000000000e1', 3, false);
insert into public.seating_plans (wedding_id, revision) values ('20000000-0000-0000-0000-0000000000e1', 4);

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.weddings, public.seating_tables to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('e1');
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000e1'), 'Alex', 'the owner is named by the first name at the start');

set local role authenticated;
select results_eq(
  $$select * from public.swap_partners('20000000-0000-0000-0000-0000000000e1')$$,
  $$values ('Sam'::text, 'Alex'::text, 2::smallint)$$, 'the owner puts the other name first');

reset role;
select results_eq(
  $$select partner_one, partner_two, owner_partner from public.weddings where id = '20000000-0000-0000-0000-0000000000e1'$$,
  $$values ('Sam'::text, 'Alex'::text, 2::smallint)$$, 'the new order is stored');
select results_eq(
  $$select first_name, couple_tie, couple_tie_to from public.guests where wedding_id = '20000000-0000-0000-0000-0000000000e1' order by first_name$$,
  $$values ('Ada', 'parent', 'two'), ('Bo', 'sibling', 'one'), ('Cy', 'child', 'both'), ('Di', null, null)$$,
  'each guest stays tied to the same person');
select results_eq(
  $$select partner, seat_index, seat_locked from public.couple_seats where wedding_id = '20000000-0000-0000-0000-0000000000e1' order by partner$$,
  $$values (1::smallint, 3::smallint, false), (2::smallint, 2::smallint, true)$$, 'each partner keeps their own chair');
select is((select revision from public.seating_plans where wedding_id = '20000000-0000-0000-0000-0000000000e1'), 5,
  'a plan open elsewhere is out of date');
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000e1'), 'Alex', 'the owner keeps their own name in the activity feed');
select results_eq(
  $$select w.partner_one, g.couple_tie_to from public.weddings w join public.guests g on g.wedding_id = w.id where w.id = '20000000-0000-0000-0000-0000000000e3'$$,
  $$values ('Kim'::text, 'one'::text)$$, 'another wedding is untouched');

select pg_temp.act_as('e2');
set local role authenticated;
select lives_ok($$select public.swap_partners('20000000-0000-0000-0000-0000000000e1')$$, 'a co-organiser can swap too');
reset role;
select results_eq(
  $$select partner_one, partner_two, owner_partner from public.weddings where id = '20000000-0000-0000-0000-0000000000e1'$$,
  $$values ('Alex'::text, 'Sam'::text, 1::smallint)$$, 'swapping twice gives the first order back');
select is((select couple_tie_to from public.guests where id = '30000000-0000-0000-0000-0000000000e1'), 'one', 'with the ties as they were');

select pg_temp.act_as('e3');
set local role authenticated;
select throws_ok($$select public.swap_partners('20000000-0000-0000-0000-0000000000e1')$$, '42501', null, 'an outsider cannot swap');
select lives_ok($$select public.swap_partners('20000000-0000-0000-0000-0000000000e3')$$, 'a wedding without a seating plan can swap');
reset role;
select is((select partner_one from public.weddings where id = '20000000-0000-0000-0000-0000000000e1'), 'Alex', 'the outsider changed nothing');

select throws_ok($$update public.weddings set owner_partner = 3 where id = '20000000-0000-0000-0000-0000000000e1'$$, '23514', null, 'the owner is one of the two');

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select public.swap_partners('20000000-0000-0000-0000-0000000000e1')$$, '42501', null, 'a signed-out visitor cannot call it');

reset role;
select * from finish();
rollback;
