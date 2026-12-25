begin;

-- The look a group link opens in (20261225160000): the couple's choice, the
-- classic one by default, and nothing without a known join code.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000e0', 'look-a@example.test'),
  ('10000000-0000-0000-0000-0000000000e1', 'look-b@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values
  ('20000000-0000-0000-0000-0000000000e0', '10000000-0000-0000-0000-0000000000e0', 'Margot', 'Arthur', 'looke0'),
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Kim', 'Lee', 'looke1');

insert into public.guest_pages (wedding_id, template)
values ('20000000-0000-0000-0000-0000000000e0', 'medallion');

set local role anon;

select is(
  public.get_wedding_by_join_code('looke0') ->> 'template', 'medallion',
  'a signed-out visitor with the join code gets the look the couple chose'
);
select is(
  public.get_wedding_by_join_code('looke1') ->> 'template', 'classic',
  'a wedding that never chose a look opens in the classic one'
);
select is(
  public.get_wedding_by_join_code('looke0') ->> 'partner_one', 'Margot',
  'the rest of the answer is still there'
);
select is(public.get_wedding_by_join_code('unknown'), null, 'an unknown code gets nothing');
select is(public.get_wedding_by_join_code(null), null, 'nor does a null one');
select throws_ok(
  $$select template from public.guest_pages$$, '42501', null,
  'the table itself stays closed to signed-out visitors'
);

reset role;
update public.guest_pages set template = 'carton' where wedding_id = '20000000-0000-0000-0000-0000000000e0';
set local role anon;
select is(
  public.get_wedding_by_join_code('looke0') ->> 'template', 'carton',
  'changing the look changes the link'
);

select * from finish();
rollback;
