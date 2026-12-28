begin;

-- Big steps and the actions that serve them (20261229100000): the team links
-- and unlinks, a step that moves flags its actions, another couple and a
-- signed-out visitor get nothing.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(18);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000f1', 'steps-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000f2', 'steps-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000f2', '10000000-0000-0000-0000-0000000000f2', 'Kim', 'Lee');
insert into public.guests (id, wedding_id, invite_token, first_name)
values ('30000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', '40000000-0000-0000-0000-0000000000f1', 'Claire');
insert into public.guest_page_moments (id, wedding_id, day, starts_at, title, visibility)
values
  ('70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', '2027-06-12', '16:30', '{"en": "Ceremony"}', 'guests'),
  ('70000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', '2027-06-12', '20:00', '{"en": "Dinner"}', 'guests'),
  ('70000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f1', '2027-06-12', '11:00', '{"en": "Caterer"}', 'organisers'),
  ('70000000-0000-0000-0000-0000000000f9', '20000000-0000-0000-0000-0000000000f2', '2027-06-12', '11:00', '{"en": "Theirs"}', 'guests');

grant select, insert, update, delete on public.guest_page_moments to authenticated;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000f1", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000f1';
set local role authenticated;

-- ---------- the team links ----------

select lives_ok(
  $$insert into public.moment_steps (moment_id, step_id, wedding_id) values
    ('70000000-0000-0000-0000-0000000000f3', '70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1'),
    ('70000000-0000-0000-0000-0000000000f3', '70000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1')$$,
  'an action serves several steps'
);
select throws_ok(
  $$insert into public.moment_steps (moment_id, step_id, wedding_id) values
    ('70000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1')$$,
  '23514', null, 'a moment does not serve itself'
);
select throws_ok(
  $$insert into public.moment_steps (moment_id, step_id, wedding_id) values
    ('70000000-0000-0000-0000-0000000000f3', '70000000-0000-0000-0000-0000000000f9', '20000000-0000-0000-0000-0000000000f1')$$,
  '23503', null, 'nor another couple''s step'
);
select lives_ok(
  $$update public.guest_page_moments set is_step = true where id = '70000000-0000-0000-0000-0000000000f3'$$,
  'the couple says what is a step'
);

-- ---------- a step that moves ----------

update public.guest_page_moments set title = '{"en": "The ceremony"}', duration_minutes = 45 where id = '70000000-0000-0000-0000-0000000000f1';
select is((select count(*)::int from public.moment_steps where to_review), 0, 'a new title or a first end flags nothing');

update public.guest_page_moments set starts_at = '15:00' where id = '70000000-0000-0000-0000-0000000000f1';
select results_eq(
  $$select step_id from public.moment_steps where to_review$$,
  $$values ('70000000-0000-0000-0000-0000000000f1'::uuid)$$,
  'another hour flags the actions of that step, and of no other'
);

update public.guest_page_moments set team_note = 'Van' where id = '70000000-0000-0000-0000-0000000000f3';
select is((select count(*)::int from public.moment_steps where to_review), 1, 'a note on the action leaves the flag');

update public.guest_page_moments set starts_at = '10:00' where id = '70000000-0000-0000-0000-0000000000f3';
select is((select count(*)::int from public.moment_steps where to_review), 0, 'moving the action clears it');

update public.guest_page_moments set duration_minutes = 90 where id = '70000000-0000-0000-0000-0000000000f1';
select is((select count(*)::int from public.moment_steps where to_review), 1, 'an end that moves flags too');

select lives_ok($$update public.moment_steps set to_review = false$$, 'the team says it still fits');
select is((select count(*)::int from public.moment_steps where to_review), 0, 'and the flag is gone');

-- ---------- everyone else ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000f2", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000f2';
select is((select count(*)::int from public.moment_steps), 0, 'another couple reads no link');
select throws_ok(
  $$insert into public.moment_steps (moment_id, step_id, wedding_id) values
    ('70000000-0000-0000-0000-0000000000f2', '70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1')$$,
  '42501', null, 'nor adds one'
);
delete from public.moment_steps;
reset role;
select is((select count(*)::int from public.moment_steps), 2, 'nor removes one');

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select * from public.moment_steps$$, '42501', null, 'a signed-out visitor cannot read the links');
select ok(
  not (public.get_guest_page('40000000-0000-0000-0000-0000000000f1') -> 'moments' -> 0 ? 'is_step'),
  'a guest is not told what is a step'
);
reset role;

-- assistant_snapshot keeps them with a moment an organiser's assistant removes,
-- to give them back: no API role can call it (assistant_undo_offers.test.sql).
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'union_private') and p.prosrc ~ 'moment_steps' and p.proname not in ('_moment_time_changed', 'assistant_snapshot')$$,
  'no other function reads the links: they are for the organisers'
);

-- ---------- a step deleted ----------

delete from public.guest_page_moments where id = '70000000-0000-0000-0000-0000000000f1';
select ok(
  (select count(*) = 1 from public.moment_steps)
  and exists (select 1 from public.guest_page_moments where id = '70000000-0000-0000-0000-0000000000f3'),
  'deleting a step keeps its actions, and their other steps'
);

select * from finish();
rollback;
