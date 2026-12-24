begin;

-- The carton look (20261224150000): a couple can pick it, their guest's link
-- says so, an unknown look is still refused, and nobody else can change it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000090', 'carton-owner@example.test'),
  ('10000000-0000-0000-0000-000000000091', 'carton-outsider@example.test');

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
  $$insert into public.guest_pages (wedding_id, template) values ('20000000-0000-0000-0000-000000000090', 'carton')$$,
  'the owner picks the carton look'
);
select throws_ok(
  $$update public.guest_pages set template = 'brutalist' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  '23514', null,
  'an unknown look is still refused'
);
select lives_ok(
  $$update public.guest_pages set template = 'medallion' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  'the medallion look is still accepted'
);
select lives_ok(
  $$update public.guest_pages set template = 'carton' where wedding_id = '20000000-0000-0000-0000-000000000090'$$,
  'and the owner can come back to the carton'
);

-- ---------- someone else ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000091", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000091';

select is_empty(
  $$update public.guest_pages set template = 'classic' where wedding_id = '20000000-0000-0000-0000-000000000090' returning wedding_id$$,
  'an outsider changes nothing'
);
select throws_ok(
  $$insert into public.guest_pages (wedding_id, template) values ('20000000-0000-0000-0000-000000000090', 'carton')$$,
  '42501', null,
  'an outsider cannot write the page'
);

reset role;
select is(
  (select template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000090'),
  'carton',
  'the look is the one the owner chose'
);

-- ---------- the guest's link ----------
set local role anon;
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000090') #>> '{page,template}',
  'carton',
  'the guest link hands out the carton look'
);

select * from finish();
rollback;
