begin;

-- The offer a payment is for (20261231100000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(10);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000d1', 'offer-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000d2', 'offer-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d2', 'Other', 'Couple');
insert into public.budget_suppliers (id, wedding_id, name) values
  ('60000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 'Barn'),
  ('60000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', 'Hire'),
  ('60000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d2', 'Elsewhere');
insert into public.budget_quotes (id, wedding_id, supplier_id, unit_price) values
  ('90000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-0000000000d1', 5000),
  ('90000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-0000000000d2', 100),
  ('90000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d2', '60000000-0000-0000-0000-0000000000d3', 10);

-- Hosted projects give authenticated this by default; a database built from
-- the migrations alone does not.
grant select on public.weddings to authenticated;
create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('d1');
set local role authenticated;

select lives_ok(
  $$insert into public.budget_payments (id, wedding_id, supplier_id, quote_id, label, amount, status) values
      ('80000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-0000000000d1', '90000000-0000-0000-0000-0000000000d1', 'Deposit', 1500, 'paid')$$,
  'a payment names the offer it is for');
select lives_ok(
  $$insert into public.budget_payments (id, wedding_id, supplier_id, label, amount) values
      ('80000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-0000000000d1', 'Balance', 10)$$,
  'or none, as code that does not know the column writes it');
select throws_ok(
  $$update public.budget_payments set quote_id = '90000000-0000-0000-0000-0000000000d2' where id = '80000000-0000-0000-0000-0000000000d2'$$,
  '23503', null, 'never another vendor''s offer');
select throws_ok(
  $$update public.budget_payments set quote_id = '90000000-0000-0000-0000-0000000000d3' where id = '80000000-0000-0000-0000-0000000000d2'$$,
  '23503', null, 'nor another couple''s');
select throws_ok(
  $$update public.budget_payments set supplier_id = null where id = '80000000-0000-0000-0000-0000000000d1'$$,
  '23514', null, 'nor an offer with no vendor');

update public.budget_quotes set supplier_id = '60000000-0000-0000-0000-0000000000d2' where id = '90000000-0000-0000-0000-0000000000d1';
select is((select supplier_id::text from public.budget_payments where id = '80000000-0000-0000-0000-0000000000d1'),
  '60000000-0000-0000-0000-0000000000d2', 'an offer moved to another vendor takes its payments along');

delete from public.budget_quotes where id = '90000000-0000-0000-0000-0000000000d1';
select results_eq(
  $$select amount, supplier_id::text, quote_id from public.budget_payments where id = '80000000-0000-0000-0000-0000000000d1'$$,
  $$values (1500::numeric, '60000000-0000-0000-0000-0000000000d2'::text, null::uuid)$$,
  'deleting an offer keeps what was paid for it');

reset role;
select pg_temp.act_as('d2');
set local role authenticated;
select is_empty($$select 1 from public.budget_payments$$, 'another couple reads none of it');
reset role;
set local role anon;
select throws_ok($$select quote_id from public.budget_payments$$, '42501', null, 'nor a signed-out visitor');

reset role;
select lives_ok($$delete from public.weddings where id = '20000000-0000-0000-0000-0000000000d1'$$, 'deleting the wedding still goes through');

select * from finish();
rollback;
