begin;

-- Provence (20270110090000): a couple can have it on file, their guest's link
-- says so, an unknown look is still refused, and nobody else can change it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(9);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000090', 'provence-owner@example.test'),
  ('10000000-0000-0000-0000-000000000091', 'provence-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-000000000090', '10000000-0000-0000-0000-000000000090', 'Margot', 'Arthur'),
  ('20000000-0000-0000-0000-000000000091', '10000000-0000-0000-0000-000000000091', 'Other', 'Couple');

insert into public.guests (id, wedding_id, invite_token, first_name)
values
  ('30000000-0000-0000-0000-000000000090', '20000000-0000-0000-0000-000000000090', '40000000-0000-0000-0000-000000000090', 'Claire');

-- ---------- the owner ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000090", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000090';
set local role authenticated;

select lives_ok(
  $$insert into public.guest_pages (wedding_id, template) values ('20000000-0000-0000-0000-000000000090', 'provence')$$,
  'the owner picks Provence'
);
select throws_ok(
  $$update public.guest_pages set template = 'brutalist' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  '23514', null,
  'an unknown look is still refused'
);
select throws_ok(
  $$update public.guest_pages set template = 'voyage' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  '23514', null,
  'so is the name this look had before'
);
select lives_ok(
  $$update public.guest_pages set template = 'medallion' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  'the medallion look is still accepted'
);
select lives_ok(
  $$update public.guest_pages set template = 'provence' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  'and the owner can come back to Provence'
);

-- ---------- someone else ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000091", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000091';

select is_empty(
  $$update public.guest_pages set template = 'classic' where wedding_id = '20000000-0000-0000-0000-000000000090' returning wedding_id$$,
  'an outsider changes nothing'
);
select throws_ok(
  $$insert into public.guest_pages (wedding_id, template) values ('20000000-0000-0000-0000-000000000090', 'provence')$$,
  '42501', null,
  'an outsider cannot write the page'
);

reset role;
select is(
  (select template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000090'),
  'provence',
  'the look is the one the owner chose'
);

-- ---------- the guest's link ----------
set local role anon;
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000090') #>> '{page,template}',
  'provence',
  'the guest link hands out Provence'
);

select * from finish();
rollback;
