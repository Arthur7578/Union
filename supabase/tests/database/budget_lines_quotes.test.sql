begin;

-- Budget lines, suppliers and quotes (20261225090000): what a signature holds,
-- and who can reach them.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(27);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000c1', 'budget-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000c2', 'budget-co@example.test'),
  ('10000000-0000-0000-0000-0000000000c3', 'budget-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000c3', '10000000-0000-0000-0000-0000000000c3', 'Other', 'Couple');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000c1', 'budget-co@example.test', '10000000-0000-0000-0000-0000000000c2', 'active', now());
insert into public.budget_lines (id, wedding_id, name) values
  ('30000000-0000-0000-0000-0000000000c3', '20000000-0000-0000-0000-0000000000c3', 'Line of B');
insert into public.budget_suppliers (id, wedding_id, name) values
  ('40000000-0000-0000-0000-0000000000c3', '20000000-0000-0000-0000-0000000000c3', 'Supplier of B');

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- the owner ----------
select pg_temp.act_as('c1');
set local role authenticated;

select lives_ok(
  $$insert into public.budget_lines (id, wedding_id, name, category, quantity) values
      ('30000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Chairs', 'Ceremony', 80),
      ('30000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-0000000000c1', 'Parasols', null, 4)$$,
  'the owner adds lines');
select lives_ok(
  $$insert into public.budget_suppliers (id, wedding_id, name, delivery_fee) values
      ('40000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Hire Co', 120)$$,
  'and a supplier with its delivery fee');
select lives_ok(
  $$insert into public.budget_quotes (id, wedding_id, line_id, supplier_id, unit_price) values
      ('50000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c1', '40000000-0000-0000-0000-0000000000c1', 2.35),
      ('50000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2', '40000000-0000-0000-0000-0000000000c1', null)$$,
  'and quotes, one without a price');

select throws_ok(
  $$insert into public.budget_suppliers (wedding_id, name) values ('20000000-0000-0000-0000-0000000000c1', ' hire co ')$$,
  '23505', null, 'the same supplier under another spelling is refused');
select throws_ok(
  $$insert into public.budget_lines (wedding_id, name) values ('20000000-0000-0000-0000-0000000000c1', '  ')$$,
  '23514', null, 'a line needs a name');
select throws_ok(
  $$insert into public.budget_quotes (wedding_id, line_id, supplier_id) values
      ('20000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c1', '40000000-0000-0000-0000-0000000000c3')$$,
  '23503', null, 'a supplier of another wedding is refused');
select throws_ok(
  $$insert into public.budget_quotes (wedding_id, line_id, supplier_id) values
      ('20000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c3', '40000000-0000-0000-0000-0000000000c1')$$,
  '23503', null, 'so is a line of another wedding');

select throws_ok(
  $$update public.budget_lines set signed_at = now() where id = '30000000-0000-0000-0000-0000000000c1'$$,
  '23514', null, 'a line with no choice cannot be signed');
select throws_ok(
  $$update public.budget_lines set chosen_quote_id = '50000000-0000-0000-0000-0000000000c2' where id = '30000000-0000-0000-0000-0000000000c1'$$,
  '23503', null, 'a line cannot choose the quote of another line');
select throws_ok(
  $$update public.budget_lines set chosen_quote_id = '50000000-0000-0000-0000-0000000000c2', signed_at = now() where id = '30000000-0000-0000-0000-0000000000c2'$$,
  '23514', 'budget_quote_without_price', 'a quote without a price cannot be signed');
select lives_ok(
  $$update public.budget_lines set chosen_quote_id = '50000000-0000-0000-0000-0000000000c1' where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'the owner chooses a quote');
select lives_ok(
  $$update public.budget_lines set signed_at = now() where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'then signs it');

select throws_ok(
  $$update public.budget_lines set quantity = 90 where id = '30000000-0000-0000-0000-0000000000c1'$$,
  '23514', 'budget_line_signed', 'the quantity of a signed line is held');
select throws_ok(
  $$update public.budget_lines set chosen_quote_id = null where id = '30000000-0000-0000-0000-0000000000c1'$$,
  '23514', null, 'so is its choice');
select throws_ok(
  $$update public.budget_quotes set unit_price = 3 where id = '50000000-0000-0000-0000-0000000000c1'$$,
  '23514', 'budget_line_signed', 'and the price of its quote');
select throws_ok(
  $$delete from public.budget_quotes where id = '50000000-0000-0000-0000-0000000000c1'$$,
  '23514', null, 'a signed quote cannot be deleted');
select lives_ok(
  $$update public.budget_lines set name = 'White chairs' where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'a signed line can still be renamed');
select lives_ok(
  $$update public.budget_lines set signed_at = null, quantity = 90 where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'taking the signature back frees the line');

-- ---------- a co-organiser ----------
reset role;
select pg_temp.act_as('c2');
set local role authenticated;
select lives_ok(
  $$update public.budget_lines set signed_at = now() where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'an active co-organiser can sign');
select is(
  (select count(*)::int from public.budget_lines where signed_at is not null), 1, 'and it is stored');

-- ---------- someone else ----------
reset role;
select pg_temp.act_as('c3');
set local role authenticated;
select is_empty(
  $$select id from public.budget_lines where wedding_id = '20000000-0000-0000-0000-0000000000c1'
    union all select id from public.budget_suppliers where wedding_id = '20000000-0000-0000-0000-0000000000c1'
    union all select id from public.budget_quotes$$,
  'an outsider reads nothing of the budget');
select throws_ok(
  $$insert into public.budget_lines (wedding_id, name) values ('20000000-0000-0000-0000-0000000000c1', 'Intruder')$$,
  '42501', null, 'an outsider cannot add a line');
select throws_ok(
  $$update public.budget_lines set wedding_id = '20000000-0000-0000-0000-0000000000c1' where id = '30000000-0000-0000-0000-0000000000c3'$$,
  '42501', null, 'nor move one of theirs into this wedding');

-- ---------- signed out ----------
reset role;
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select 1 from public.budget_lines$$, '42501', null, 'a signed-out visitor cannot read lines');
select throws_ok($$select 1 from public.budget_quotes$$, '42501', null, 'nor quotes');

-- ---------- deleting ----------
reset role;
select lives_ok(
  $$delete from public.weddings where id = '20000000-0000-0000-0000-0000000000c1'$$,
  'a wedding with a signed quote can be deleted');
select is(
  (select count(*)::int from public.budget_lines where wedding_id = '20000000-0000-0000-0000-0000000000c1')
  + (select count(*)::int from public.budget_quotes) + (select count(*)::int from public.budget_suppliers),
  1, 'and takes its budget with it, no one else''s');

select * from finish();
rollback;
