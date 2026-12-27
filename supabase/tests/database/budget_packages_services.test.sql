begin;

-- Budget lines, suppliers and quotes (20261225160000, 20261226163700): packages, one
-- choice per line, what a signature holds, and who can reach them.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(52);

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

-- The hosted project gives this by default; a database built from the
-- migrations alone does not. Row level security still decides which rows.
grant select on public.weddings to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- the owner ----------
select pg_temp.act_as('c1');
set local role authenticated;
select lives_ok(
  $$insert into public.budget_lines (id, wedding_id, name, category, quantity, service) values
      ('30000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Chairs', 'Ceremony', 80, 'rental'),
      ('30000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-0000000000c1', 'Parasols', null, 4, null),
      ('30000000-0000-0000-0000-0000000000c4', '20000000-0000-0000-0000-0000000000c1', 'Venue', null, 1, 'venue')$$,
  'the owner adds lines');
select lives_ok(
  $$insert into public.budget_suppliers (id, wedding_id, name, delivery_fee, services) values ('40000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-0000000000c1', 'Hire Co', 120, '{rental,flowers}')$$,
  'and a supplier with no offer yet');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c1', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 2.35, 'is_flat', false, 'included', jsonb_build_array('Cushions')), array['30000000-0000-0000-0000-0000000000c1']::uuid[])$$,
  'and an offer for one line, priced each');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c2', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 300, 'is_flat', false, 'name', 'Full set'), array['30000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  'and a package from the same supplier, over two lines');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c3', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', null), array['30000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  'and an offer without a price');
select is(
  (select string_agg(is_flat::text || included::text, ' ' order by id) from public.budget_quotes where wedding_id = '20000000-0000-0000-0000-0000000000c1'), 'false{Cushions} true{} true{}', 'a package has one price for all; what is included is kept');

-- ---------- what is refused ----------
select throws_ok(
  $$insert into public.budget_suppliers (wedding_id, name) values ('20000000-0000-0000-0000-0000000000c1', ' hire co ')$$,
  '23505', null, 'the same supplier under another spelling');
select throws_ok(
  $$insert into public.budget_lines (wedding_id, name) values ('20000000-0000-0000-0000-0000000000c1', '  ')$$,
  '23514', null, 'a line without a name');
select throws_ok(
  $$insert into public.budget_lines (wedding_id, name, service) values ('20000000-0000-0000-0000-0000000000c1', 'x', 'Not a code')$$,
  '23514', null, 'a service that is not a code');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c9', 'supplier_id', '40000000-0000-0000-0000-0000000000c3', 'unit_price', 1), array['30000000-0000-0000-0000-0000000000c1']::uuid[])$$,
  '23503', null, 'a supplier of another wedding');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c9', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 1), array['30000000-0000-0000-0000-0000000000c3']::uuid[])$$,
  '23503', null, 'a line of another wedding');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c9', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 1), array[]::uuid[])$$,
  '23514', 'budget_quote_without_line', 'an offer for no line');
select throws_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c3')$$,
  '23514', null, 'choosing an offer without a price');
select throws_ok(
  $$update public.budget_quotes set signed_at = now() where id = '50000000-0000-0000-0000-0000000000c1'$$,
  '23514', null, 'signing an offer that is not chosen');

-- ---------- choosing ----------
select lives_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c1')$$,
  'the owner chooses an offer');
select lives_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c2')$$,
  'then the package that shares a line with it');
select is(
  (select string_agg(right(id::text, 2), ' ' order by id) from public.budget_quotes where chosen_at is not null), 'c2', 'which takes its place: a line never has two');
select throws_ok(
  $$update public.budget_quotes set chosen_at = now() where id = '50000000-0000-0000-0000-0000000000c1'$$,
  '23514', 'budget_line_already_chosen', 'even by writing to the table directly');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c4', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 5000), array['30000000-0000-0000-0000-0000000000c4']::uuid[])$$,
  'an offer for another line');
select lives_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c4')$$,
  'can be chosen too');
select is(
  (select string_agg(right(id::text, 2), ' ' order by id) from public.budget_quotes where chosen_at is not null), 'c2 c4', 'and both hold');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c4', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 6000), array['30000000-0000-0000-0000-0000000000c4', '30000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  'covering one more line');
select is(
  (select string_agg(right(id::text, 2), ' ' order by id) from public.budget_quotes where chosen_at is not null), 'c2', 'takes the choice back');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c4', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 5000), array['30000000-0000-0000-0000-0000000000c4']::uuid[])$$,
  'the offer goes back to its line');

-- ---------- a signature ----------
select lives_ok(
  $$update public.budget_quotes set signed_at = now() where id = '50000000-0000-0000-0000-0000000000c2'$$,
  'the owner signs the package');
select throws_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c1')$$,
  '23514', 'budget_line_already_chosen', 'a signed choice is not replaced');
select throws_ok(
  $$update public.budget_lines set quantity = 90 where id = '30000000-0000-0000-0000-0000000000c1'$$,
  '23514', 'budget_quote_signed', 'the quantity of its lines is held');
select throws_ok(
  $$delete from public.budget_lines where id = '30000000-0000-0000-0000-0000000000c1'$$,
  '23514', 'budget_quote_signed', 'so are the lines themselves');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c2', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 310), array['30000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  '23514', 'budget_quote_signed', 'and its price');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c2', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 300), array['30000000-0000-0000-0000-0000000000c1']::uuid[])$$,
  '23514', 'budget_quote_signed', 'and what it covers');
select throws_ok(
  $$delete from public.budget_quotes where id = '50000000-0000-0000-0000-0000000000c2'$$,
  '23514', 'budget_quote_signed', 'it cannot be deleted');
select throws_ok(
  $$delete from public.budget_suppliers where id = '40000000-0000-0000-0000-0000000000c1'$$,
  '23514', 'budget_quote_signed', 'nor through its supplier');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c2', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 300, 'note', 'Paid by card'), array['30000000-0000-0000-0000-0000000000c2', '30000000-0000-0000-0000-0000000000c1']::uuid[])$$,
  'its note can still change');
select lives_ok(
  $$update public.budget_lines set name = 'White chairs' where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'and a line its name');
select lives_ok(
  $$update public.budget_quotes set signed_at = null where id = '50000000-0000-0000-0000-0000000000c2'$$,
  'the signature can be taken back');

-- ---------- deleting a line ----------
select lives_ok(
  $$delete from public.budget_lines where id = '30000000-0000-0000-0000-0000000000c1'$$,
  'a line can then go');
select is(
  (select string_agg(right(id::text, 2) || ':' || to_confirm, ' ' order by id) from public.budget_quotes where wedding_id = '20000000-0000-0000-0000-0000000000c1'), 'c2:true c3:false c4:false', 'with its own offer; the package stays, its price to confirm');

-- ---------- a co-organiser ----------
reset role;
select pg_temp.act_as('c2');
set local role authenticated;
select lives_ok(
  $$update public.budget_quotes set signed_at = now() where id = '50000000-0000-0000-0000-0000000000c2'$$,
  'an active co-organiser can sign');
select is(
  (select count(*)::int from public.budget_quotes where signed_at is not null), 1, 'and it is stored');

-- ---------- someone else ----------
reset role;
select pg_temp.act_as('c3');
set local role authenticated;
select is_empty(
  $$select id from public.budget_lines where wedding_id = '20000000-0000-0000-0000-0000000000c1'
    union all select id from public.budget_suppliers where wedding_id = '20000000-0000-0000-0000-0000000000c1'
    union all select id from public.budget_quotes
    union all select quote_id from public.budget_quote_lines$$,
  'an outsider reads nothing of the budget');
select throws_ok(
  $$insert into public.budget_lines (wedding_id, name) values ('20000000-0000-0000-0000-0000000000c1', 'Intruder')$$,
  '42501', null, 'an outsider cannot add a line');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c8', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 1), array['30000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  '42501', null, 'nor an offer');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c4', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 1), array['30000000-0000-0000-0000-0000000000c4']::uuid[])$$,
  '42501', null, 'nor change one');
select throws_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c4')$$,
  '23503', 'budget_quote_gone', 'nor choose one');
select throws_ok(
  $$update public.budget_lines set wedding_id = '20000000-0000-0000-0000-0000000000c1' where id = '30000000-0000-0000-0000-0000000000c3'$$,
  '42501', null, 'nor move a line of theirs into this wedding');

-- ---------- signed out ----------
reset role;
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select 1 from public.budget_lines$$, '42501', null, 'a signed-out visitor cannot read budget_lines');
select throws_ok($$select 1 from public.budget_quotes$$, '42501', null, 'a signed-out visitor cannot read budget_quotes');
select throws_ok($$select 1 from public.budget_quote_lines$$, '42501', null, 'a signed-out visitor cannot read budget_quote_lines');
select throws_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000c4')$$,
  '42501', null, 'nor choose');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000c1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000c8', 'supplier_id', '40000000-0000-0000-0000-0000000000c1', 'unit_price', 1), array['30000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  '42501', null, 'nor add an offer');

-- ---------- deleting the wedding ----------
reset role;
select lives_ok(
  $$delete from public.weddings where id = '20000000-0000-0000-0000-0000000000c1'$$,
  'a wedding with a signed quote can be deleted');
select is(
  (select (select count(*) from public.budget_lines where wedding_id = '20000000-0000-0000-0000-0000000000c1')
  + (select count(*) from public.budget_quotes) + (select count(*) from public.budget_quote_lines) + (select count(*) from public.budget_suppliers)), 1::bigint, 'and takes its budget with it, no one else''s');

select * from finish();
rollback;
