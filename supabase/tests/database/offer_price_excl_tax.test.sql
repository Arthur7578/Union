begin;

-- A price typed excluding tax (20270102090000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(20);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000f1', 'tax-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000f2', 'tax-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000f2', '10000000-0000-0000-0000-0000000000f2', 'Other', 'Couple');
insert into public.budget_suppliers (id, wedding_id, name) values
  ('60000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Hire');
insert into public.budget_lines (id, wedding_id, name) values
  ('70000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Chairs'),
  ('70000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'Candles'),
  ('70000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f1', 'Arch');

-- Hosted projects give authenticated this by default; a database built from
-- the migrations alone does not.
grant select on public.weddings to authenticated;
create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.save(extra jsonb, lines uuid[] default array['70000000-0000-0000-0000-0000000000f1', '70000000-0000-0000-0000-0000000000f2']::uuid[])
returns void language sql as $$
  select public.save_budget_quote('20000000-0000-0000-0000-0000000000f1',
    '{"id": "90000000-0000-0000-0000-0000000000f1", "supplier_id": "60000000-0000-0000-0000-0000000000f1", "unit_price": 120}'::jsonb || extra, lines);
$$;
-- What the columns hold for the one offer: tax included, as typed, rate.
create function pg_temp.held() returns text language sql as $$
  select concat_ws(' / ', unit_price, coalesce(price_excl_tax::text, 'none'), coalesce(tax_rate::text, 'none')) from public.budget_quotes;
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('f1');
set local role authenticated;

select lives_ok($$select pg_temp.save('{}')$$, 'a price tax included asks for nothing more');
select is(pg_temp.held(), '120.00 / none / none', 'and says nothing about tax');
select lives_ok($$select pg_temp.save('{"unit_price": 120, "price_excl_tax": 100, "tax_rate": 20}')$$, 'a price excluding tax is kept beside it');
select is(pg_temp.held(), '120.00 / 100.00 / 20.00', 'with its rate');
select lives_ok($$select pg_temp.save('{"unit_price": 120, "note": "Older page"}')$$, 'a page that does not know them still saves');
select is(pg_temp.held(), '120.00 / 100.00 / 20.00', 'and leaves them when the price is the same');
select lives_ok($$select pg_temp.save('{"unit_price": 90}')$$, 'it can change the price');
select is(pg_temp.held(), '90.00 / none / none', 'which it types tax included');
select lives_ok($$select pg_temp.save('{"unit_price": 10.54, "price_excl_tax": 9.99, "tax_rate": 5.5}')$$, 'a rate can have a decimal, and the result is rounded to the cent');
select throws_ok($$select pg_temp.save('{"unit_price": 144, "price_excl_tax": 100, "tax_rate": 20}')$$, '23514', null, 'a price converted twice is refused');
select throws_ok($$select pg_temp.save('{"unit_price": 100, "price_excl_tax": 100, "tax_rate": null}')$$, '23514', null, 'a price excluding tax needs its rate');
select throws_ok($$select pg_temp.save('{"unit_price": null, "price_excl_tax": 100, "tax_rate": 20}')$$, '23514', null, 'and its price tax included');
select throws_ok($$select pg_temp.save('{"unit_price": 250, "price_excl_tax": 100, "tax_rate": 150}')$$, '23514', null, 'a rate over 100 is refused');
select throws_ok($$select pg_temp.save('{"supplier_id": null, "home_made": true, "unit_price": 120, "price_excl_tax": 100, "tax_rate": 20}')$$, '23514', null, 'a home-made offer has no tax');
select lives_ok($$select pg_temp.save('{"unit_price": 120, "price_excl_tax": null, "tax_rate": null}')$$, 'it can go back to tax included');
select is(pg_temp.held(), '120.00 / none / none', 'with nothing left of the other');

select pg_temp.save('{"unit_price": 0.01, "price_excl_tax": 0.01, "tax_rate": 20}');
select public.choose_budget_quote('90000000-0000-0000-0000-0000000000f1');
update public.budget_quotes set signed_at = now();
select throws_ok($$update public.budget_quotes set tax_rate = 10$$, '23514', 'budget_quote_signed', 'a signed offer keeps its rate, even when the rounded price is the same');

reset role;
select pg_temp.act_as('f2');
set local role authenticated;
update public.budget_quotes set price_excl_tax = 0, tax_rate = 0, unit_price = 0;
reset role;
select is((select price_excl_tax from public.budget_quotes), 0.01, 'another couple cannot change it');
set local role anon;
select throws_ok($$select price_excl_tax from public.budget_quotes$$, '42501', null, 'a signed-out visitor sees nothing');
select throws_ok($$select public.save_budget_quote('20000000-0000-0000-0000-0000000000f1', '{}', '{}')$$, '42501', null, 'nor saves anything');

reset role;
select * from finish();
rollback;
