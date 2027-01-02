begin;

-- The page made for one wedding (20270109100000): its organisers read it
-- whatever look is on file, nobody else does, and no guest link returns it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000092', 'bespoke-owner@example.test'),
  ('10000000-0000-0000-0000-000000000093', 'bespoke-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-000000000092', '10000000-0000-0000-0000-000000000092', 'Margot', 'Arthur'),
  ('20000000-0000-0000-0000-000000000093', '10000000-0000-0000-0000-000000000093', 'Other', 'Couple');

insert into public.guests (id, wedding_id, invite_token, first_name)
values
  ('30000000-0000-0000-0000-000000000092', '20000000-0000-0000-0000-000000000092', '40000000-0000-0000-0000-000000000092', 'Claire');

insert into public.guest_pages (wedding_id, template, bespoke_template)
values ('20000000-0000-0000-0000-000000000092', 'carton', 'provence');
insert into public.guest_pages (wedding_id) values ('20000000-0000-0000-0000-000000000093');

select is(
  (select bespoke_template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000093'),
  null,
  'a wedding has no page of its own unless one was made for it'
);
select throws_ok(
  $$update public.guest_pages set bespoke_template = 'carton' where wedding_id = '20000000-0000-0000-0000-000000000093'$$,
  '23514', null,
  'a look offered to everyone is not a page made for one wedding'
);

-- ---------- the owner ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000092", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000092';
set local role authenticated;

select lives_ok(
  $$update public.guest_pages set template = 'provence' where wedding_id = '20000000-0000-0000-0000-000000000092'$$,
  'the owner picks the page made for them'
);
select lives_ok(
  $$update public.guest_pages set template = 'medallion' where wedding_id = '20000000-0000-0000-0000-000000000092'$$,
  'then another look'
);
select is(
  (select bespoke_template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000092'),
  'provence',
  'and their own page is still known'
);

-- ---------- someone else ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000093", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000093';

select is_empty(
  $$select bespoke_template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000092'$$,
  'an outsider does not read it'
);
select is_empty(
  $$update public.guest_pages set bespoke_template = null where wedding_id = '20000000-0000-0000-0000-000000000092' returning wedding_id$$,
  'nor change it'
);

-- ---------- the guest's link ----------
reset role;
set local role anon;
select is(
  (public.get_guest_page('40000000-0000-0000-0000-000000000092') -> 'page') ? 'bespoke_template',
  false,
  'the guest link says nothing of it'
);

select * from finish();
rollback;
