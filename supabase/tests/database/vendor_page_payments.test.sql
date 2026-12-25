begin;

-- Vendor contacts and payments (20261231090000): what is stored, what a paid
-- payment holds back, and that only the team reads any of it, never a guest.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(34);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000f1', 'pay-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000f2', 'pay-co@example.test'),
  ('10000000-0000-0000-0000-0000000000f3', 'pay-outsider@example.test'),
  ('10000000-0000-0000-0000-0000000000f4', 'pay-guest@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, join_code) values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam', 'paycodea'),
  ('20000000-0000-0000-0000-0000000000f3', '10000000-0000-0000-0000-0000000000f3', 'Other', 'Couple', 'paycodeb');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000f1', 'pay-co@example.test', '10000000-0000-0000-0000-0000000000f2', 'active', now());
-- A guest with an account of their own, linked to their invitation: still a guest.
insert into public.profiles (id) values ('10000000-0000-0000-0000-0000000000f4') on conflict do nothing;
insert into public.guests (id, wedding_id, invite_token, first_name, email, profile_id) values
  ('30000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', '40000000-0000-0000-0000-0000000000f1',
   'Claire', 'pay-guest@example.test', '10000000-0000-0000-0000-0000000000f4');
insert into public.budget_suppliers (id, wedding_id, name) values
  ('60000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f3', 'Elsewhere');
insert into public.budget_lines (id, wedding_id, name) values
  ('70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Dress'),
  ('70000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f3', 'Their dress');

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- Hosted projects give authenticated this by default; a database built from
-- the migrations alone does not. The guard on a paid vendor reads it.
grant select on public.weddings to authenticated;

-- ---------- the team writes ----------

select pg_temp.act_as('f1');
set local role authenticated;

select lives_ok(
  $$insert into public.budget_suppliers (id, wedding_id, name, place, website, note) values
      ('60000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Moss Studio', 'Canary town', 'canary.example', 'Canary note'),
      ('60000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'Oak Barn', null, null, null)$$,
  'the owner notes where a vendor is based, their website and a note, or none');
select lives_ok(
  $$insert into public.budget_supplier_contacts (wedding_id, supplier_id, name, role, phone, email) values
      ('20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f1', 'Canary Person', 'Florist', '+33600000000', 'canary@example.test'),
      ('20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f1', null, 'On the day', '+33600000001', null)$$,
  'a vendor has several contacts, a name or a phone being enough');
select throws_ok(
  $$insert into public.budget_supplier_contacts (wedding_id, supplier_id, role) values
      ('20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f1', 'Florist')$$,
  '23514', null, 'a role alone is nobody to call');
select throws_ok(
  $$insert into public.budget_supplier_contacts (wedding_id, supplier_id, name) values
      ('20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f3', 'Canary')$$,
  '23503', null, 'a contact cannot join another couple''s vendor');
select throws_ok(
  $$insert into public.budget_supplier_contacts (wedding_id, supplier_id, name) values
      ('20000000-0000-0000-0000-0000000000f3', '60000000-0000-0000-0000-0000000000f3', 'Canary')$$,
  '42501', null, 'nor another couple''s wedding');

select lives_ok(
  $$insert into public.budget_payments (id, wedding_id, supplier_id, line_id, label, amount, due_on, status, paid_on, payer_name) values
      ('80000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f1', null, 'Canary deposit', 300, '2027-01-10', 'paid', '2027-01-08', 'A parent'),
      ('80000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f2', null, 'Balance', 700, null, 'check', null, null),
      ('80000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f1', null, '70000000-0000-0000-0000-0000000000f1', 'Shop', 900.50, null, 'paid', null, null),
      ('80000000-0000-0000-0000-0000000000f4', '20000000-0000-0000-0000-0000000000f1', null, null, 'Small things', 20, null, 'due', null, null)$$,
  'payments go to a vendor, to a line without one, or to neither; a paid one may have no day');
select throws_ok(
  $$update public.budget_payments set line_id = '70000000-0000-0000-0000-0000000000f1' where id = '80000000-0000-0000-0000-0000000000f1'$$,
  '23514', null, 'never both a vendor and a line');
select throws_ok(
  $$update public.budget_payments set amount = 0 where id = '80000000-0000-0000-0000-0000000000f4'$$,
  '23514', null, 'a payment of nothing is refused');
select throws_ok(
  $$update public.budget_payments set status = 'late' where id = '80000000-0000-0000-0000-0000000000f4'$$,
  '23514', null, 'an unknown status is refused');
select throws_ok(
  $$update public.budget_payments set paid_on = '2027-01-01' where id = '80000000-0000-0000-0000-0000000000f4'$$,
  '23514', null, 'a day of payment needs the payment to be paid');
select throws_ok(
  $$update public.budget_payments set supplier_id = '60000000-0000-0000-0000-0000000000f3' where id = '80000000-0000-0000-0000-0000000000f4'$$,
  '23503', null, 'another couple''s vendor is refused');
select throws_ok(
  $$update public.budget_payments set line_id = '70000000-0000-0000-0000-0000000000f3' where id = '80000000-0000-0000-0000-0000000000f4'$$,
  '23503', null, 'and another couple''s line');
select throws_ok(
  $$insert into public.budget_payments (wedding_id, label, amount) values ('20000000-0000-0000-0000-0000000000f3', 'Canary', 5)$$,
  '42501', null, 'and another couple''s wedding');

-- ---------- money paid is not erased with something else ----------

select throws_ok(
  $$delete from public.budget_suppliers where id = '60000000-0000-0000-0000-0000000000f1'$$,
  '23514', 'budget_supplier_paid', 'a vendor who was paid cannot be deleted');
select lives_ok(
  $$delete from public.budget_suppliers where id = '60000000-0000-0000-0000-0000000000f2'$$,
  'one who was not can');
select is_empty(
  $$select 1 from public.budget_payments where id = '80000000-0000-0000-0000-0000000000f2'$$,
  'and what was only planned with them goes too');
delete from public.budget_lines where id = '70000000-0000-0000-0000-0000000000f1';
select results_eq(
  $$select label, amount, line_id from public.budget_payments where id = '80000000-0000-0000-0000-0000000000f3'$$,
  $$values ('Shop'::text, 900.50::numeric, null::uuid)$$,
  'deleting a line keeps what was paid for it');

-- ---------- a co-organiser ----------

reset role;
select pg_temp.act_as('f2');
set local role authenticated;
select is((select count(*)::int from public.budget_supplier_contacts), 2, 'a co-organiser reads the contacts');
update public.budget_payments set status = 'paid', paid_on = '2027-02-01' where id = '80000000-0000-0000-0000-0000000000f4';
select is((select paid_on::text from public.budget_payments where id = '80000000-0000-0000-0000-0000000000f4'), '2027-02-01', 'and marks a payment paid');

-- ---------- another couple ----------

reset role;
select pg_temp.act_as('f3');
set local role authenticated;
select is_empty($$select 1 from public.budget_supplier_contacts$$, 'another couple reads no contact');
select is_empty($$select 1 from public.budget_payments$$, 'nor payment');
delete from public.budget_supplier_contacts;
update public.budget_supplier_contacts set phone = '0';
delete from public.budget_payments;
update public.budget_payments set amount = 1;
reset role;
select is((select count(*)::int from public.budget_supplier_contacts where phone <> '0'), 2, 'and changes no contact');
select is((select sum(amount) from public.budget_payments), 1220.50::numeric, 'nor payment');

-- ---------- a guest, signed in to their own account ----------

select pg_temp.act_as('f4');
set local role authenticated;
select is_empty($$select 1 from public.budget_supplier_contacts$$, 'a signed-in guest reads no contact');
select is_empty($$select 1 from public.budget_payments$$, 'nor payment');
select is_empty($$select 1 from public.budget_suppliers$$, 'nor vendor');
select throws_ok(
  $$insert into public.budget_supplier_contacts (wedding_id, supplier_id, name) values
      ('20000000-0000-0000-0000-0000000000f1', '60000000-0000-0000-0000-0000000000f1', 'Guest')$$,
  '42501', null, 'and adds none');

-- ---------- a guest with their link only ----------

reset role;
insert into public.guest_page_moments (wedding_id, day, title, visibility, supplier_id) values
  ('20000000-0000-0000-0000-0000000000f1', '2027-06-12', '{"en": "Ceremony"}', 'guests', '60000000-0000-0000-0000-0000000000f1');
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select 1 from public.budget_supplier_contacts$$, '42501', null, 'a signed-out visitor cannot read the contacts');
select throws_ok($$select 1 from public.budget_payments$$, '42501', null, 'nor the payments');
select throws_ok(
  $$insert into public.budget_payments (wedding_id, label, amount) values ('20000000-0000-0000-0000-0000000000f1', 'x', 1)$$,
  '42501', null, 'nor write one');
select ok(
  public.get_guest_page('40000000-0000-0000-0000-0000000000f1')::text like '%Ceremony%',
  'the guest page shows the moment the vendor is on');
select ok(
  (public.get_guest_page('40000000-0000-0000-0000-0000000000f1')::text
    || public.get_invitation('40000000-0000-0000-0000-0000000000f1')::text
    || public.get_wedding_by_join_code('paycodea')::text) !~* 'canary|33600000|Moss',
  'and neither the vendor, their contacts nor a payment');

reset role;
select ok(
  not has_function_privilege('anon', 'public._budget_supplier_guard()', 'execute'),
  'the guard is not callable from outside');
delete from public.weddings where id = '20000000-0000-0000-0000-0000000000f1';
select is(
  (select count(*)::int from public.budget_supplier_contacts) + (select count(*)::int from public.budget_payments),
  0, 'deleting a wedding deletes its contacts and payments, paid ones too');

select * from finish();
rollback;
