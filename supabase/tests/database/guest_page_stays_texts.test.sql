begin;

-- Where to stay per language, and the shuttle on the Carton look
-- (20261225130000): the couple writes them, nobody else does, guests read
-- them only through their link.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000095', 'stays-owner@example.test'),
  ('10000000-0000-0000-0000-000000000096', 'stays-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-000000000095', '10000000-0000-0000-0000-000000000095', 'Margot', 'Arthur'),
  ('20000000-0000-0000-0000-000000000096', '10000000-0000-0000-0000-000000000096', 'Other', 'Couple');

insert into public.guests (id, wedding_id, invite_token, first_name)
values ('30000000-0000-0000-0000-000000000095', '20000000-0000-0000-0000-000000000095', '40000000-0000-0000-0000-000000000095', 'Claire');

insert into public.room_blocks (id, wedding_id, name, price_note, note)
values ('60000000-0000-0000-0000-000000000095', '20000000-0000-0000-0000-000000000095', 'Au domaine', '90 €', 'Deposit paid');

-- The hosted project gives these by default; a database built from the
-- migrations alone does not. Row level security still decides which rows.
grant select on public.weddings to authenticated;
grant select, update on public.room_blocks to authenticated;

-- ---------- the owner writes ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000095", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000095';
set local role authenticated;

select lives_ok(
  $$insert into public.guest_pages (wedding_id, template, shuttle, stays_intro)
    values ('20000000-0000-0000-0000-000000000095', 'classic', '{"fr": "Navette samedi"}', '{"fr": "Quatre lieux", "en": "Four places"}')$$,
  'the owner writes the line above the places to stay'
);
select lives_ok(
  $$update public.room_blocks set guest_name = '{"en": "At the estate"}', guest_text = '{"fr": "Sur place", "en": "On site"}'
    where id = '60000000-0000-0000-0000-000000000095'$$,
  'the owner writes a place''s texts per language'
);
select throws_ok(
  $$update public.room_blocks set guest_text = '{"fr": 42}' where id = '60000000-0000-0000-0000-000000000095'$$,
  '23514', null,
  'a place''s text that is not a locale map of strings is refused'
);
select throws_ok(
  $$update public.guest_pages set stays_intro = '"Quatre lieux"' where wedding_id = '20000000-0000-0000-0000-000000000095'$$,
  '23514', null,
  'an intro that is not a locale map is refused'
);

-- ---------- someone else ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000096", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000096';
update public.room_blocks set guest_text = '{"fr": "Pirate"}' where id = '60000000-0000-0000-0000-000000000095';
update public.guest_pages set stays_intro = '{"fr": "Pirate"}' where wedding_id = '20000000-0000-0000-0000-000000000095';
reset role;

select is(
  (select guest_text ->> 'fr' from public.room_blocks where id = '60000000-0000-0000-0000-000000000095'),
  'Sur place',
  'another couple cannot change a place''s texts'
);
select is(
  (select stays_intro ->> 'fr' from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000095'),
  'Quatre lieux',
  'another couple cannot change the intro'
);

-- ---------- the guest, signed out ----------
set local role anon;
select throws_ok(
  $$select guest_text from public.room_blocks$$,
  '42501', null,
  'a guest cannot read the table'
);
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000095') -> 'stays',
  '[{"id": "60000000-0000-0000-0000-000000000095", "name": "Au domaine", "price_note": "90 €", "guest_name": {"en": "At the estate"}, "guest_text": {"fr": "Sur place", "en": "On site"}}]'::jsonb,
  'a guest reads a place''s texts, never the couple''s note'
);
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000095') #>> '{page,stays_intro,en}',
  'Four places',
  'a guest reads the intro'
);
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000095') #> '{page,shuttle}',
  'null'::jsonb,
  'on the other looks the shuttle waits for a yes'
);
reset role;

update public.guest_pages set template = 'carton' where wedding_id = '20000000-0000-0000-0000-000000000095';
set local role anon;
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000095') #>> '{page,shuttle,fr}',
  'Navette samedi',
  'on the carton look every guest reads the shuttle'
);
select throws_ok(
  $$select public.get_guest_page('40000000-0000-0000-0000-0000000000fe')$$,
  'P0001', 'Invalid invitation token',
  'an unknown link still gets nothing'
);
reset role;

select * from finish();
rollback;
