begin;

-- An assistant corrects an offer, changes and removes a vendor, and all of it
-- can be undone (20270105100000).

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(43);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'offers-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'offers-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, default_locale) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'fr'),
  ('20000000-0000-0000-0000-0000000000e3', '10000000-0000-0000-0000-0000000000e3', 'Other', 'Couple', 'fr');

create function pg_temp.act_as(p text, p_client text) returns void language sql as $$
  select set_config('request.jwt.claims', (
    json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::jsonb
    || case when p_client is null then '{}'::jsonb else jsonb_build_object('client_id', p_client) end)::text, true),
    set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.i(p text) returns uuid language sql immutable as $$ select ('60000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function pg_temp.w() returns uuid language sql immutable as $$ select '20000000-0000-0000-0000-0000000000e1'::uuid $$;
create function pg_temp.fix(p text, p_offer jsonb, p_lines text[] default null, p_chosen boolean default false) returns void language sql as $$
  select public.assistant_update_offer(pg_temp.w(), pg_temp.i(p), p_offer, (select array_agg(pg_temp.i(l)) from unnest(p_lines) l), p_chosen);
$$;
create function pg_temp.remove(p_kind text, p text, p_mode text default 'if_clear') returns text language sql as $$
  select coalesce(refused, nullif(array_to_string(cautions, '+'), ''), 'ok') from public.assistant_remove(pg_temp.w(), p_kind, array[pg_temp.i(p)], p_mode);
$$;
create function pg_temp.undo(p text) returns text language sql as $$
  select string_agg(coalesce(u.reason, 'undone'), ',') from public.undo_assistant_changes(pg_temp.w(), array[
    (select c.activity_id from public.assistant_changes(pg_temp.w()) c where c.row_id = pg_temp.i(p) limit 1)]) u;
$$;
create function pg_temp.offer(p text) returns text language sql security definer as $$
  select concat_ws(' ', coalesce(q.name, '-'), coalesce(q.unit_price::text, '?'), coalesce(q.price_excl_tax::text, '-'), coalesce(q.tax_rate::text, '-'), coalesce(q.note, '-'),
    case when q.chosen_at is not null then 'chosen' else 'open' end,
    (select string_agg(right(ql.line_id::text, 2) || ':' || ql.supply_status, '+' order by ql.line_id) from public.budget_quote_lines ql where ql.quote_id = q.id))
  from public.budget_quotes q where q.id = pg_temp.i(p);
$$;
create function pg_temp.everything() returns jsonb language sql security definer set timezone = 'UTC' as $$
  select jsonb_build_object(
    'vendors', (select jsonb_agg(to_jsonb(t) order by t.id) from public.budget_suppliers t),
    'contacts', (select jsonb_agg(to_jsonb(t) order by t.id) from public.budget_supplier_contacts t),
    'quotes', (select jsonb_agg(to_jsonb(t) order by t.id) from public.budget_quotes t),
    'covered', (select jsonb_agg(to_jsonb(t) order by t.quote_id, t.line_id) from public.budget_quote_lines t),
    'moments', (select jsonb_agg(to_jsonb(t) order by t.id) from public.guest_page_moments t));
$$;
create temp table kept (held jsonb);
grant execute on all functions in schema pg_temp to anon, authenticated;
-- As on the hosted project, where signed-in people hold the table privileges.
grant select, insert, update on public.weddings, public.budget_lines, public.budget_suppliers, public.budget_quotes, public.budget_quote_lines to authenticated;

insert into public.budget_lines (id, wedding_id, name) values (pg_temp.i('b1'), pg_temp.w(), 'Tent'), (pg_temp.i('b2'), pg_temp.w(), 'Flowers'), (pg_temp.i('b3'), pg_temp.w(), 'Cake');
insert into public.budget_lines (id, wedding_id, name) values (pg_temp.i('bf'), '20000000-0000-0000-0000-0000000000e3', 'Not yours');
insert into public.budget_suppliers (id, wedding_id, name, place) values (pg_temp.i('51'), pg_temp.w(), 'Fleurs & Co', 'Aix'), (pg_temp.i('52'), pg_temp.w(), 'Paid', null), (pg_temp.i('53'), pg_temp.w(), 'Signed', null), (pg_temp.i('54'), pg_temp.w(), 'Idle', null);
insert into public.budget_suppliers (id, wedding_id, name) values (pg_temp.i('5f'), '20000000-0000-0000-0000-0000000000e3', 'Theirs');
insert into public.budget_supplier_contacts (id, wedding_id, supplier_id, name, phone) values (pg_temp.i('71'), pg_temp.w(), pg_temp.i('51'), 'Zoé', '0612345678');
insert into public.guest_page_moments (id, wedding_id, day, title, visibility, supplier_id) values (pg_temp.i('c1'), pg_temp.w(), '2027-06-12', '{"fr": "Montage"}', 'organisers', pg_temp.i('51'));
insert into public.budget_payments (wedding_id, supplier_id, label, amount) values (pg_temp.w(), pg_temp.i('52'), 'Deposit', 50);
insert into public.budget_quotes (id, wedding_id, supplier_id, name, unit_price, price_excl_tax, tax_rate, note, included, to_confirm, sourcing, chosen_at) values
  (pg_temp.i('d1'), pg_temp.w(), pg_temp.i('51'), 'Peonies', 120, 100, 20, 'By email', '{Vases}', true, 'rent', now()),
  (pg_temp.i('d2'), pg_temp.w(), pg_temp.i('53'), null, 900, null, null, null, '{}', false, null, now()),
  (pg_temp.i('d3'), pg_temp.w(), pg_temp.i('54'), null, 10, null, null, null, '{}', false, null, null);
insert into public.budget_quotes (id, wedding_id, supplier_id, unit_price) values (pg_temp.i('df'), '20000000-0000-0000-0000-0000000000e3', pg_temp.i('5f'), 1);
insert into public.budget_quote_lines (quote_id, line_id, wedding_id, supply_status) values
  (pg_temp.i('d1'), pg_temp.i('b2'), pg_temp.w(), 'ordered'), (pg_temp.i('d2'), pg_temp.i('b3'), pg_temp.w(), 'todo'), (pg_temp.i('d3'), pg_temp.i('b1'), pg_temp.w(), 'todo');
update public.budget_quotes set signed_at = now() where id = pg_temp.i('d2');
insert into kept values (pg_temp.everything());

-- ---------- who may ----------
select ok(not has_function_privilege('anon', f, 'execute'), 'signed-out visitors cannot call ' || f)
from unnest(array['public.assistant_update_offer(uuid, uuid, jsonb, uuid[], boolean)', 'public.assistant_changes(uuid)']) f;
select pg_temp.act_as('e1', null);
set local role authenticated;
select throws_ok($$select pg_temp.fix('d1', '{"note": "x"}')$$, '42501', null, 'a plain session corrects in Union, not here');
reset role;
select pg_temp.act_as('e3', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select throws_ok($$select pg_temp.fix('d1', '{"note": "x"}', null, true)$$, '42501', null, 'an outsider''s assistant is refused');
select throws_ok($$select pg_temp.remove('vendor', '54', 'confirmed')$$, '42501', null, 'and removes no vendor');
update public.budget_suppliers set place = 'Taken' where wedding_id = pg_temp.w();
reset role;
select is((select count(*) from public.budget_suppliers where place = 'Taken'), 0::bigint, 'nor changes one');

-- ---------- correcting an offer ----------
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select throws_ok($$select pg_temp.fix('df', '{"note": "x"}')$$, '22023', null, 'another wedding''s offer is not found');
select throws_ok($$select pg_temp.fix('d3', '{}', '{bf}')$$, '23503', null, 'nor can one cover another wedding''s line');
select throws_ok($$select pg_temp.fix('d3', '{}', '{}'::text[] || null::text)$$, null, null, 'nor no line at all');
select throws_ok($$select pg_temp.fix('d1', '{"unit_price": 1}')$$, 'P0001', null, 'a choice made since the question stops it');
select lives_ok($$select pg_temp.fix('d3', '{}')$$, 'giving nothing changes nothing');
select is((select count(*) from public.assistant_changes(pg_temp.w())), 0::bigint, 'and leaves no line');
reset role;
select is(pg_temp.everything(), (select held from kept), 'nothing has moved so far');

set local role authenticated;
select pg_temp.fix('d1', '{"note": "By phone", "signed_at": "2027-01-01", "supplier_id": null, "price_excl_tax": 3}', null, true);
select is(pg_temp.offer('d1'), 'Peonies 120.00 100.00 20.00 By phone chosen b2:ordered', 'only what was given changes, and only what may');
reset role;
select is((select included || array[to_confirm::text, sourcing] from public.budget_quotes where id = pg_temp.i('d1')), '{Vases,true,rent}'::text[], 'what it includes, and the rest, stay');
set local role authenticated;
select pg_temp.fix('d1', '{"unit_price": 150}', null, true);
select is(pg_temp.offer('d1'), 'Peonies 150.00 - - By phone chosen b2:ordered', 'a price with tax takes the place of the one without; the choice stays');
select results_eq(
  $$select name, was, became from public.assistant_changes(pg_temp.w()) limit 1$$,
  $$values ('Fleurs & Co · Peonies', '{"unit_price": 120.00, "price_excl_tax": 100.00, "tax_rate": 20.00}'::jsonb, '{"unit_price": 150, "price_excl_tax": null, "tax_rate": null}'::jsonb)$$, 'it says what it replaced');
select is(pg_temp.undo('d1'), 'undone', 'and is undone');
select is(pg_temp.offer('d1'), 'Peonies 120.00 100.00 20.00 By phone chosen b2:ordered', 'with its tax');
select is(pg_temp.undo('d1'), 'undone', 'one after the other');
reset role;
select is(pg_temp.everything(), (select held from kept), 'back to the start');

-- ---------- the lines it covers ----------
set local role authenticated;
select pg_temp.fix('d1', '{}', '{b1}', true);
select is(pg_temp.offer('d1'), 'Peonies 120.00 100.00 20.00 By email open b1:todo', 'other lines take the choice back');
select is((select became -> 'lines' from public.assistant_changes(pg_temp.w()) limit 1), jsonb_build_object(pg_temp.i('b1'), 'todo'), 'the lines are part of the change');
select is(pg_temp.undo('d1'), 'undone', 'undone');
reset role;
select is(pg_temp.everything(), (select held from kept), 'the line is back, ordered, and the choice too');
set local role authenticated;
select pg_temp.fix('d1', '{}', '{b1}', true);
reset role;
select pg_temp.act_as('e1', null);
insert into public.budget_quotes (id, wedding_id, supplier_id, unit_price, chosen_at) values (pg_temp.i('d4'), pg_temp.w(), pg_temp.i('54'), 5, now());
insert into public.budget_quote_lines (quote_id, line_id, wedding_id) values (pg_temp.i('d4'), pg_temp.i('b2'), pg_temp.w());
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is(pg_temp.undo('d1'), 'changed_since', 'not over another offer chosen for that line since');
reset role;
select pg_temp.act_as('e1', null);
delete from public.budget_quotes where id = pg_temp.i('d4');
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is(pg_temp.undo('d1'), 'undone', 'once it is gone, yes');

-- ---------- what is signed ----------
select throws_ok($$select pg_temp.fix('d2', '{"unit_price": 800}', null, true)$$, '23514', 'budget_quote_signed', 'a signed price stays');
select throws_ok($$select pg_temp.fix('d2', '{}', '{b1}', true)$$, '23514', 'budget_quote_signed', 'and its lines');
select pg_temp.fix('d2', '{"note": "Balance in May"}', null, true);
select is(pg_temp.offer('d2'), '- 900.00 - - Balance in May chosen b3:todo', 'its note can be written');
select is(pg_temp.undo('d2'), 'undone', 'and undone');
select pg_temp.fix('d1', '{"unit_price": 130}', null, true);
reset role;
select pg_temp.act_as('e1', null);
update public.budget_quotes set signed_at = now() where id = pg_temp.i('d1');
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is(pg_temp.undo('d1'), 'signed', 'a price signed since is not put back');
reset role;
select pg_temp.act_as('e1', null);
update public.budget_quotes set signed_at = null, unit_price = 120, price_excl_tax = 100, tax_rate = 20 where id = pg_temp.i('d1');
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');

-- ---------- an offer added, then corrected ----------
set local role authenticated;
select public.assistant_add_offer(pg_temp.w(), null, 'New One', '{"unit_price": 7}', array[pg_temp.i('b1')]);
select public.assistant_update_offer(pg_temp.w(), (select row_id from public.assistant_changes(pg_temp.w()) where name = 'New One'), '{"unit_price": 8}');
select results_eq(
  $$select reason from public.undo_assistant_changes(pg_temp.w(), (select array_agg(activity_id) from public.assistant_changes(pg_temp.w()) where name = 'New One'))$$,
  $$values (null::text), (null)$$, 'both are undone');

-- ---------- a vendor ----------
update public.budget_suppliers set place = 'Marseille', delivery_fee = 30 where id = pg_temp.i('51');
select results_eq($$select kind, name, became from public.assistant_changes(pg_temp.w()) where row_id = pg_temp.i('51')$$,
  $$values ('vendor', 'Fleurs & Co', '{"place": "Marseille", "delivery_fee": 30.00}'::jsonb)$$, 'a vendor''s details are changed and traced');
select is(pg_temp.undo('51'), 'undone', 'and undone');
select is(pg_temp.remove('vendor', '5f', 'confirmed'), 'not_found', 'another wedding''s vendor is not found');
select is(pg_temp.remove('vendor', '52', 'confirmed') || ' ' || pg_temp.remove('vendor', '53', 'confirmed'), 'has_payments signed', 'one with a payment never goes, nor one with a signature');
select is(pg_temp.remove('vendor', '51'), 'not_added_by_you+has_offers+chosen+has_contacts', 'one with offers asks first');
reset role;
select is(pg_temp.everything(), (select held from kept), 'and is still there');
set local role authenticated;
select pg_temp.remove('vendor', '51', 'confirmed');
select is_empty($$select 1 from public.budget_suppliers where id = pg_temp.i('51')$$, 'a yes removes it');
select is(pg_temp.undo('51'), 'undone', 'and that is undone');
reset role;
select is(pg_temp.everything(), (select held from kept), 'with its offers, contacts, and the moment it was on');
set local role authenticated;
select public.assistant_add_offer(pg_temp.w(), null, 'Mine', '{"unit_price": 7}', array[pg_temp.i('b1')]);
reset role;
select pg_temp.act_as('e1', null);
delete from public.budget_quotes where unit_price = 7;
select pg_temp.act_as('e1', '40000000-0000-0000-0000-0000000000e1');
set local role authenticated;
select is((select array_to_string(cautions, '+') from public.assistant_remove(pg_temp.w(), 'vendor', array[(select id from public.budget_suppliers where name = 'Mine')], 'if_clear')), '',
  'a vendor made along with an offer goes at once');

select * from finish();
rollback;
