begin;

-- Budget target, themes and envelopes, moments, home-made offers
-- (20261227100000), and who can reach them.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000d1', 'themes-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000d2', 'themes-co@example.test'),
  ('10000000-0000-0000-0000-0000000000d3', 'themes-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000d3', '10000000-0000-0000-0000-0000000000d3', 'Other', 'Couple');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000d1', 'themes-co@example.test', '10000000-0000-0000-0000-0000000000d2', 'active', now());
insert into public.guest_page_moments (id, wedding_id, day, title) values
  ('60000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', '2027-06-19', '{"en":"Ceremony"}'),
  ('60000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', '2027-06-19', '{"en":"Dinner"}'),
  ('60000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d3', '2027-07-01', '{"en":"Theirs"}');
insert into public.budget_suppliers (id, wedding_id, name) values
  ('40000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 'Hire Co');

-- The hosted project gives this by default; a database built from the
-- migrations alone does not. Row level security still decides which rows.
grant select on public.weddings to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;
create function pg_temp.themes() returns text language sql as $$
  select string_agg(name || ':' || coalesce(planned_amount::text, '-') || ':' || complete, ' ' order by name)
    from public.budget_categories where wedding_id = '20000000-0000-0000-0000-0000000000d1';
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- the owner: target and themes ----------
select pg_temp.act_as('d1');
set local role authenticated;
select lives_ok(
  $$insert into public.budget_targets (wedding_id, amount) values ('20000000-0000-0000-0000-0000000000d1', 20000)$$,
  'the owner sets a target');
select throws_ok(
  $$update public.budget_targets set amount = -1 where wedding_id = '20000000-0000-0000-0000-0000000000d1'$$,
  '23514', null, 'never below zero');
select lives_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', null, 'Decor', 900, false)$$,
  'adds a theme with its envelope, before any line');
select lives_ok(
  $$insert into public.budget_lines (id, wedding_id, name, category, planned_amount) values
      ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 'Arch', ' decor ', 150),
      ('30000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', 'Chairs', 'Hire', null),
      ('30000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d1', 'Rings', null, 0)$$,
  'and lines, as main does: by the name of the theme');
select is(
  (select category from public.budget_lines where id = '30000000-0000-0000-0000-0000000000d1'), 'Decor', 'another spelling is the same theme');
select is(pg_temp.themes(), 'Decor:900.00:false Hire:-:false', 'and a new name makes a new one, with no envelope');
select lives_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', 'Decor', 'Decor and flowers', 1000, true)$$,
  'a theme is renamed');
select is(
  (select category from public.budget_lines where id = '30000000-0000-0000-0000-0000000000d1'), 'Decor and flowers', 'its lines follow');
select lives_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', 'Decor', 'Decor and flowers', 1000, true)$$,
  'the same change sent twice');
select is(pg_temp.themes(), 'Decor and flowers:1000.00:true Hire:-:false', 'adds nothing');
select throws_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', 'Hire', 'DECOR and flowers', 1, false)$$,
  '23505', null, 'a theme cannot take the name of another');
select throws_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', null, '  ', 1, false)$$,
  '23514', null, 'nor go without a name');
select throws_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', null, 'X', -5, false)$$,
  '23514', null, 'nor have an envelope below zero');
select throws_ok(
  $$update public.budget_lines set planned_amount = -1 where id = '30000000-0000-0000-0000-0000000000d1'$$,
  '23514', null, 'nor a line a planned amount below zero');
select lives_ok(
  $$delete from public.budget_categories where name = 'Hire'$$,
  'a theme can be deleted');
select is(
  (select coalesce(category, 'none') || ':' || name from public.budget_lines where id = '30000000-0000-0000-0000-0000000000d2'), 'none:Chairs', 'its lines stay, to sort');

-- ---------- moments ----------
select lives_ok(
  $$insert into public.budget_line_moments (line_id, moment_id, wedding_id) values
      ('30000000-0000-0000-0000-0000000000d2', '60000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1'),
      ('30000000-0000-0000-0000-0000000000d2', '60000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1')$$,
  'a line is used at two moments');
select throws_ok(
  $$insert into public.budget_line_moments (line_id, moment_id, wedding_id) values
      ('30000000-0000-0000-0000-0000000000d2', '60000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d1')$$,
  '23503', null, 'never at a moment of another wedding');

-- ---------- home-made offers ----------
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000d1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000d1', 'supplier_id', null, 'home_made', true, 'made_by', 'Robin', 'unit_price', 0), array['30000000-0000-0000-0000-0000000000d1']::uuid[])$$,
  'a home-made offer, with nothing to buy');
select lives_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000d1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000d2', 'supplier_id', '40000000-0000-0000-0000-0000000000d1', 'unit_price', 200), array['30000000-0000-0000-0000-0000000000d1']::uuid[])$$,
  'against a vendor''s, sent as main sends it');
select lives_ok(
  $$select public.choose_budget_quote('50000000-0000-0000-0000-0000000000d2'), public.choose_budget_quote('50000000-0000-0000-0000-0000000000d1')$$,
  'the vendor is chosen, then the home-made one');
select is(
  (select string_agg(right(id::text, 2) || made_by || progress, ' ') from public.budget_quotes where chosen_at is not null), 'd1Robintodo', 'which takes the vendor''s place');
select lives_ok(
  $$update public.budget_quotes set progress = 'ready' where id = '50000000-0000-0000-0000-0000000000d1'$$, 'it moves on to ready');
select throws_ok(
  $$update public.budget_quotes set progress = 'maybe' where id = '50000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'only to a known step');
select throws_ok(
  $$update public.budget_quotes set signed_at = now() where id = '50000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'and is never signed');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000d1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000d3', 'supplier_id', '40000000-0000-0000-0000-0000000000d1', 'home_made', true, 'unit_price', 1), array['30000000-0000-0000-0000-0000000000d1']::uuid[])$$,
  '23514', null, 'a home-made offer has no vendor');
select throws_ok(
  $$select public.save_budget_quote('20000000-0000-0000-0000-0000000000d1', jsonb_build_object('id', '50000000-0000-0000-0000-0000000000d3', 'unit_price', 1), array['30000000-0000-0000-0000-0000000000d1']::uuid[])$$,
  '23514', null, 'and any other offer has one');

-- ---------- a co-organiser ----------
reset role;
select pg_temp.act_as('d2');
set local role authenticated;
select lives_ok(
  $$update public.budget_targets set amount = 21000$$, 'an active co-organiser changes the target');
select is((select amount from public.budget_targets), 21000.00, 'and it is stored');

-- ---------- someone else ----------
reset role;
select pg_temp.act_as('d3');
set local role authenticated;
select is_empty(
  $$select wedding_id from public.budget_targets union all select wedding_id from public.budget_categories
    union all select wedding_id from public.budget_line_moments$$,
  'an outsider reads nothing');
select throws_ok(
  $$insert into public.budget_targets (wedding_id, amount) values ('20000000-0000-0000-0000-0000000000d1', 1)$$, '42501', null, 'nor sets the target');
select throws_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', 'Decor and flowers', 'Mine', 1, false)$$, '42501', null, 'nor touches a theme');
select throws_ok(
  $$insert into public.budget_line_moments (line_id, moment_id, wedding_id) values
      ('30000000-0000-0000-0000-0000000000d1', '60000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1')$$,
  '42501', null, 'nor files a line');

-- ---------- signed out ----------
reset role;
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select 1 from public.budget_targets$$, '42501', null, 'a signed-out visitor cannot read budget_targets');
select throws_ok($$select 1 from public.budget_categories$$, '42501', null, 'nor budget_categories');
select throws_ok($$select 1 from public.budget_line_moments$$, '42501', null, 'nor budget_line_moments');
select throws_ok(
  $$select public.save_budget_category('20000000-0000-0000-0000-0000000000d1', null, 'X', 1, false)$$, '42501', null, 'nor save a theme');

-- ---------- cascades ----------
reset role;
select lives_ok(
  $$delete from public.guest_page_moments where id = '60000000-0000-0000-0000-0000000000d1'$$, 'a moment leaves the programme');
select is(
  (select count(*)::int from public.budget_line_moments) * 10 + (select count(*)::int from public.budget_lines where wedding_id = '20000000-0000-0000-0000-0000000000d1'),
  13, 'only its link goes: the line and its other moment stay');
select lives_ok(
  $$delete from public.weddings where id = '20000000-0000-0000-0000-0000000000d1'$$, 'the wedding can be deleted');
select is(
  (select count(*) from public.budget_targets) + (select count(*) from public.budget_categories) + (select count(*) from public.budget_line_moments),
  0::bigint, 'and takes its budget with it');

select * from finish();
rollback;
