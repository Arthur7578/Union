begin;

-- Rent or buy, who handles a line, ordered and received (20270101090000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(17);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'decor-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'decor-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000e2', '10000000-0000-0000-0000-0000000000e2', 'Other', 'Couple');
insert into public.budget_suppliers (id, wedding_id, name) values
  ('60000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Hire');
insert into public.budget_lines (id, wedding_id, name) values
  ('70000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Chairs'),
  ('70000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', 'Candles'),
  ('70000000-0000-0000-0000-0000000000e3', '20000000-0000-0000-0000-0000000000e1', 'Arch');

-- Hosted projects give authenticated this by default; a database built from
-- the migrations alone does not.
grant select on public.weddings to authenticated;
create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.save(extra jsonb, lines uuid[] default array['70000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-0000000000e2']::uuid[])
returns void language sql as $$
  select public.save_budget_quote('20000000-0000-0000-0000-0000000000e1',
    '{"id": "90000000-0000-0000-0000-0000000000e1", "supplier_id": "60000000-0000-0000-0000-0000000000e1", "unit_price": 300}'::jsonb || extra, lines);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('e1');
set local role authenticated;

select lives_ok($$select pg_temp.save('{"sourcing": "rent"}')$$, 'an offer says it is rented');
select lives_ok($$select pg_temp.save('{"note": "Older page"}')$$, 'a page that does not know rent or buy still saves');
select is((select sourcing from public.budget_quotes), 'rent', 'and leaves it as it was');
select lives_ok($$select pg_temp.save('{"sourcing": null}')$$, 'it can be taken back');
select is((select sourcing from public.budget_quotes), null, 'to not said');
select throws_ok($$select pg_temp.save('{"sourcing": "borrow"}')$$, '23514', null, 'nothing else than rent or buy');
select throws_ok($$select pg_temp.save('{"supplier_id": null, "home_made": true, "sourcing": "buy"}')$$, '23514', null, 'a home-made offer is neither');

update public.budget_lines set handled_by = 'Robin' where id = '70000000-0000-0000-0000-0000000000e3';
select is((select handled_by from public.budget_lines where name = 'Arch'), 'Robin', 'someone handles a line before any offer');
select throws_ok($$update public.budget_lines set handled_by = ' '$$, '23514', null, 'a blank name is refused');

select is((select array_agg(distinct supply_status) from public.budget_quote_lines), array['todo'], 'nothing is ordered to start with');
select public.choose_budget_quote('90000000-0000-0000-0000-0000000000e1');
update public.budget_quotes set signed_at = now();
update public.budget_quote_lines set supply_status = 'received' where line_id = '70000000-0000-0000-0000-0000000000e1';
select results_eq(
  $$select line_id::text, supply_status from public.budget_quote_lines order by line_id$$,
  $$values ('70000000-0000-0000-0000-0000000000e1', 'received'), ('70000000-0000-0000-0000-0000000000e2', 'todo')$$,
  'part of a signed package can have arrived');
select throws_ok($$update public.budget_quote_lines set supply_status = 'lost'$$, '23514', null, 'an unknown status is refused');
select throws_ok(
  $$update public.budget_quote_lines set line_id = '70000000-0000-0000-0000-0000000000e3', supply_status = 'ordered' where line_id = '70000000-0000-0000-0000-0000000000e2'$$,
  '23514', null, 'what a signed offer covers is still held');

update public.budget_quotes set signed_at = null;
select pg_temp.save('{}', array['70000000-0000-0000-0000-0000000000e1', '70000000-0000-0000-0000-0000000000e3']::uuid[]);
select results_eq(
  $$select line_id::text, supply_status from public.budget_quote_lines order by line_id$$,
  $$values ('70000000-0000-0000-0000-0000000000e1', 'received'), ('70000000-0000-0000-0000-0000000000e3', 'todo')$$,
  'covering other lines keeps where the ones that stay are');

reset role;
select pg_temp.act_as('e2');
set local role authenticated;
update public.budget_quote_lines set supply_status = 'returned';
update public.budget_lines set handled_by = 'Someone else';
reset role;
select is((select count(*)::int from public.budget_quote_lines where supply_status = 'returned'), 0, 'another couple cannot mark it');
select is((select count(*)::int from public.budget_lines where handled_by = 'Someone else'), 0, 'nor say who handles it');
set local role anon;
select throws_ok($$select supply_status from public.budget_quote_lines$$, '42501', null, 'a signed-out visitor sees nothing');

reset role;
select * from finish();
rollback;
