begin;

-- A programme moment set in a part of the day (20261225150000): what the
-- couple may write, what the database refuses, and what a guest link reads.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(9);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000d0', 'daypart-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000d1', 'daypart-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-0000000000d0', '10000000-0000-0000-0000-0000000000d0', 'Margot', 'Arthur');

insert into public.guests (id, wedding_id, invite_token, first_name)
values
  ('30000000-0000-0000-0000-0000000000d0', '20000000-0000-0000-0000-0000000000d0', '40000000-0000-0000-0000-0000000000d0', 'Claire');

-- ---------- the owner writes ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000d0", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000d0';
set local role authenticated;

select lives_ok(
  $$insert into public.guest_page_moments (wedding_id, day, starts_at, day_part, title)
    values
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', '20:00', null, '{"fr": "Dîner"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', null, 'evening', '{"fr": "Fête"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', '16:30', null, '{"fr": "Cérémonie"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', null, 'afternoon', '{"fr": "Arrivée"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', '10:00', null, '{"fr": "Coiffeur"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', null, 'morning', '{"fr": "Café"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', null, null, '{"fr": "Sans heure"}')$$,
  'a moment takes an exact hour, a part of the day, or neither'
);

select throws_ok(
  $$insert into public.guest_page_moments (wedding_id, day, day_part, title)
    values ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', 'teatime', '{"fr": "Thé"}')$$,
  '23514', null,
  'an unknown part of the day is refused'
);

select throws_ok(
  $$insert into public.guest_page_moments (wedding_id, day, starts_at, day_part, title)
    values ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', '18:30', 'evening', '{"fr": "Cocktail"}')$$,
  '23514', null,
  'an exact hour and a part of the day together are refused'
);

select lives_ok(
  $$insert into public.guest_page_moments (wedding_id, day, starts_at, day_part, title)
    values
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-13', '13:00', null, '{"fr": "Pétanque"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-13', null, 'afternoon_evening', '{"fr": "Piscine"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-13', '10:00', null, '{"fr": "Café"}'),
      ('20000000-0000-0000-0000-0000000000d0', '2027-06-13', null, 'morning_afternoon', '{"fr": "Brunch"}')$$,
  'a moment may run over two parts of the day in a row'
);

-- ---------- someone else's wedding ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000d1", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000d1';

select throws_ok(
  $$insert into public.guest_page_moments (wedding_id, day, day_part, title)
    values ('20000000-0000-0000-0000-0000000000d0', '2027-06-12', 'morning', '{"fr": "Intrus"}')$$,
  '42501', null,
  'an outsider cannot add a moment to the couple''s programme'
);

update public.guest_page_moments set day_part = 'morning'
 where wedding_id = '20000000-0000-0000-0000-0000000000d0' and day_part = 'evening';

reset role;

select is(
  (select count(*)::int from public.guest_page_moments
    where wedding_id = '20000000-0000-0000-0000-0000000000d0' and day_part = 'evening'),
  1,
  'an outsider cannot change a moment''s part of the day'
);

-- ---------- what a guest link reads ----------

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;

select is(
  (select array_agg(m #>> '{title,fr}' order by ord) from jsonb_array_elements(
    public.get_guest_page('40000000-0000-0000-0000-0000000000d0') -> 'moments'
  ) with ordinality as t(m, ord)),
  array['Sans heure', 'Café', 'Coiffeur', 'Arrivée', 'Cérémonie', 'Fête', 'Dîner', 'Brunch', 'Café', 'Piscine', 'Pétanque'],
  'a part of the day comes at its start, among the exact hours'
);

select is(
  (select array_agg(coalesce(m ->> 'day_part', m ->> 'starts_at', '-') order by ord) from jsonb_array_elements(
    public.get_guest_page('40000000-0000-0000-0000-0000000000d0') -> 'moments'
  ) with ordinality as t(m, ord)),
  array['-', 'morning', '10:00', 'afternoon', '16:30', 'evening', '20:00', 'morning_afternoon', '10:00', 'afternoon_evening', '13:00'],
  'each moment carries its hour or its part of the day'
);

select throws_ok(
  $$select public.get_guest_page('40000000-0000-0000-0000-0000000000df')$$,
  'P0001', 'Invalid invitation token',
  'an unknown link reads nothing'
);

reset role;

select * from finish();
rollback;
