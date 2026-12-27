begin;

-- Merging two records of one person (20261226154700) keeps what only the
-- removed record held: form answers, groups, chair and seating wishes. When
-- both records say something, the kept one wins.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000f1', 'merge-all-owner@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam');
insert into public.seating_tables (id, wedding_id, name, shape, capacity) values
  ('50000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Lavender', 'round', 8),
  ('50000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'Olive', 'round', 8);
insert into public.seating_plans (wedding_id, revision) values ('20000000-0000-0000-0000-0000000000f1', 4);

-- Each merge is "source into target":
--   02 into 01   only the source holds anything
--   04 into 03   both hold something
--   06 into 05   the target has a table and no chair, the source a chair there
--   08 into 07   the two replied differently
--   0a into 09   the two replied the same
--   0e and 0f are the people the wishes are about
insert into public.guests (id, wedding_id, first_name, seating_table_id, seat_index, seat_locked) values
  ('30000000-0000-0000-0000-000000000f01', '20000000-0000-0000-0000-0000000000f1', 'Pat', null, null, false),
  ('30000000-0000-0000-0000-000000000f02', '20000000-0000-0000-0000-0000000000f1', 'Pat', '50000000-0000-0000-0000-0000000000f1', 3, true),
  ('30000000-0000-0000-0000-000000000f03', '20000000-0000-0000-0000-0000000000f1', 'Max', '50000000-0000-0000-0000-0000000000f1', 4, false),
  ('30000000-0000-0000-0000-000000000f04', '20000000-0000-0000-0000-0000000000f1', 'Max', '50000000-0000-0000-0000-0000000000f2', 0, true),
  ('30000000-0000-0000-0000-000000000f05', '20000000-0000-0000-0000-0000000000f1', 'Lou', '50000000-0000-0000-0000-0000000000f2', null, false),
  ('30000000-0000-0000-0000-000000000f06', '20000000-0000-0000-0000-0000000000f1', 'Lou', '50000000-0000-0000-0000-0000000000f2', 5, false),
  ('30000000-0000-0000-0000-000000000f07', '20000000-0000-0000-0000-0000000000f1', 'Kit', null, null, false),
  ('30000000-0000-0000-0000-000000000f08', '20000000-0000-0000-0000-0000000000f1', 'Kit', null, null, false),
  ('30000000-0000-0000-0000-000000000f09', '20000000-0000-0000-0000-0000000000f1', 'Jo', null, null, false),
  ('30000000-0000-0000-0000-000000000f0a', '20000000-0000-0000-0000-0000000000f1', 'Jo', null, null, false),
  ('30000000-0000-0000-0000-000000000f0e', '20000000-0000-0000-0000-0000000000f1', 'Eve', null, null, false),
  ('30000000-0000-0000-0000-000000000f0f', '20000000-0000-0000-0000-0000000000f1', 'Fay', null, null, false);

insert into public.guest_groups (id, wedding_id, name) values
  ('70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Friends'),
  ('70000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'Work');
insert into public.guest_group_members (guest_id, group_id) values
  ('30000000-0000-0000-0000-000000000f02', '70000000-0000-0000-0000-0000000000f1'),
  ('30000000-0000-0000-0000-000000000f03', '70000000-0000-0000-0000-0000000000f1'),
  ('30000000-0000-0000-0000-000000000f04', '70000000-0000-0000-0000-0000000000f1'),
  ('30000000-0000-0000-0000-000000000f04', '70000000-0000-0000-0000-0000000000f2');

insert into public.forms (id, wedding_id, kind, title) values
  ('80000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'custom', 'Shuttle'),
  ('80000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'custom', 'Songs');
insert into public.forms (id, wedding_id, kind, purpose, title) values
  ('80000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f1', 'rsvp', 'primary', 'RSVP')
  on conflict do nothing;
insert into public.form_responses (form_id, guest_id, answers) values
  ('80000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f02', '{"q": "yes"}'),
  ('80000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f03', '{"q": "kept"}'),
  ('80000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f04', '{"q": "dropped"}'),
  ('80000000-0000-0000-0000-0000000000f2', '30000000-0000-0000-0000-000000000f04', '{"q": "Abba"}'),
  ('80000000-0000-0000-0000-0000000000f3', '30000000-0000-0000-0000-000000000f08', '{"diet": "vegan"}'),
  ('80000000-0000-0000-0000-0000000000f3', '30000000-0000-0000-0000-000000000f0a', '{"diet": "nuts"}');
insert into public.rsvps (guest_id, status) values
  ('30000000-0000-0000-0000-000000000f07', 'declined'),
  ('30000000-0000-0000-0000-000000000f08', 'attending'),
  ('30000000-0000-0000-0000-000000000f09', 'attending'),
  ('30000000-0000-0000-0000-000000000f0a', 'attending');

insert into public.guest_relationships (wedding_id, from_guest, to_guest, kind)
select '20000000-0000-0000-0000-0000000000f1', a::uuid, b::uuid, 'partner_of'
  from (values
    ('30000000-0000-0000-0000-000000000f07', '30000000-0000-0000-0000-000000000f0e'),
    ('30000000-0000-0000-0000-000000000f0e', '30000000-0000-0000-0000-000000000f07'),
    ('30000000-0000-0000-0000-000000000f08', '30000000-0000-0000-0000-000000000f0f'),
    ('30000000-0000-0000-0000-000000000f0f', '30000000-0000-0000-0000-000000000f08')) as p(a, b);

-- 02 is the lower id of one pair and the higher id of none; 04 holds a wish
-- about its own double, one the kept record contradicts, and one of its own.
insert into public.seating_wishes (wedding_id, guest_a, guest_b, kind) values
  ('20000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f02', '30000000-0000-0000-0000-000000000f0e', 'apart'),
  ('20000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f03', '30000000-0000-0000-0000-000000000f04', 'near'),
  ('20000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f03', '30000000-0000-0000-0000-000000000f0e', 'near'),
  ('20000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f04', '30000000-0000-0000-0000-000000000f0e', 'apart'),
  ('20000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f04', '30000000-0000-0000-0000-000000000f0f', 'apart'),
  -- Kit 08 is split from a partner the kept Kit does not have.
  ('20000000-0000-0000-0000-0000000000f1', '30000000-0000-0000-0000-000000000f08', '30000000-0000-0000-0000-000000000f0f', 'split');

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000f1", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000f1';
set local role authenticated;

select lives_ok($$select public.owner_merge_guests('30000000-0000-0000-0000-000000000f02', '30000000-0000-0000-0000-000000000f01')$$, 'merge: only the source holds anything');
select lives_ok($$select public.owner_merge_guests('30000000-0000-0000-0000-000000000f04', '30000000-0000-0000-0000-000000000f03')$$, 'merge: both hold something');
select lives_ok($$select public.owner_merge_guests('30000000-0000-0000-0000-000000000f06', '30000000-0000-0000-0000-000000000f05')$$, 'merge: same table, one chair');
select lives_ok($$select public.owner_merge_guests('30000000-0000-0000-0000-000000000f08', '30000000-0000-0000-0000-000000000f07')$$, 'merge: replies that differ');
select lives_ok($$select public.owner_merge_guests('30000000-0000-0000-0000-000000000f0a', '30000000-0000-0000-0000-000000000f09')$$, 'merge: replies that agree');

reset role;

-- ---------- form answers ----------
select results_eq(
  $$select answers ->> 'q' from public.form_responses where guest_id = '30000000-0000-0000-0000-000000000f01'$$,
  $$values ('yes')$$, 'answers given only by the source move to the kept guest');
select results_eq(
  $$select answers ->> 'q' from public.form_responses where guest_id = '30000000-0000-0000-0000-000000000f03' order by 1$$,
  $$values ('Abba'), ('kept')$$, 'on a form both answered the kept guest''s answers win; the other form''s move');
select is_empty(
  $$select 1 from public.form_responses where guest_id = '30000000-0000-0000-0000-000000000f07'$$,
  'RSVP answers given with a reply that is dropped do not join a different reply');
select results_eq(
  $$select answers ->> 'diet' from public.form_responses where guest_id = '30000000-0000-0000-0000-000000000f09'$$,
  $$values ('nuts')$$, 'RSVP answers move when both gave the same reply');

-- ---------- groups ----------
select results_eq(
  $$select right(group_id::text, 2) from public.guest_group_members where guest_id = '30000000-0000-0000-0000-000000000f01'$$,
  $$values ('f1')$$, 'the source''s group moves to the kept guest');
select results_eq(
  $$select right(group_id::text, 2) from public.guest_group_members where guest_id = '30000000-0000-0000-0000-000000000f03' order by 1$$,
  $$values ('f1'), ('f2')$$, 'groups add up, without a double');

-- ---------- chairs ----------
select results_eq(
  $$select right(seating_table_id::text, 2), seat_index::int, seat_locked from public.guests where id = '30000000-0000-0000-0000-000000000f01'$$,
  $$values ('f1', 3, true)$$, 'an unseated guest takes the source''s chair, lock included');
select results_eq(
  $$select right(seating_table_id::text, 2), seat_index::int, seat_locked from public.guests where id = '30000000-0000-0000-0000-000000000f03'$$,
  $$values ('f1', 4, false)$$, 'a seated guest is not moved');
select results_eq(
  $$select right(seating_table_id::text, 2), seat_index::int from public.guests where id = '30000000-0000-0000-0000-000000000f05'$$,
  $$values ('f2', 5)$$, 'a guest at the table without a chair takes the source''s chair there');

-- ---------- wishes ----------
select results_eq(
  $$select right(guest_b::text, 2), kind from public.seating_wishes where guest_a = '30000000-0000-0000-0000-000000000f01'$$,
  $$values ('0e', 'apart')$$, 'the source''s "keep apart" moves to the kept guest');
select results_eq(
  $$select right(guest_b::text, 2), kind from public.seating_wishes where guest_a = '30000000-0000-0000-0000-000000000f03' order by 1$$,
  $$values ('0e', 'near'), ('0f', 'apart')$$, 'wishes add up; on the same pair the kept guest''s wins, and none is about themself');
select is_empty(
  $$select 1 from public.seating_wishes where '30000000-0000-0000-0000-000000000f07' in (guest_a, guest_b)$$,
  'a wish to split a couple goes with the partner who is not kept');

-- ---------- a plan open elsewhere ----------
select is(
  (select revision from public.seating_plans where wedding_id = '20000000-0000-0000-0000-0000000000f1'), 9,
  'each merge makes a seating plan open elsewhere reload instead of saving over it');

select * from finish();
rollback;
