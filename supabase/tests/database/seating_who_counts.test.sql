begin;

-- Whose reply counts as "to seat" (20261223090000): the wedding's team sets
-- it, saving the plan leaves it alone, nobody else can read or change it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000c1', 'counts-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000c3', 'counts-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000c1', 'Alex', 'Sam');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.seating_tables, public.weddings to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('c1');
set local role authenticated;
select lives_ok(
  $$insert into public.seating_plans (wedding_id, count_pending) values ('20000000-0000-0000-0000-0000000000c1', true)
    on conflict (wedding_id) do update set count_pending = excluded.count_pending$$,
  'the owner counts guests without a reply before any plan exists');
select results_eq(
  $$select count_maybe, count_pending, revision from public.seating_plans$$,
  $$values (false, true, 0)$$, 'maybe is not counted unless asked, and the plan is still at its first revision');
select is(
  public.save_seating_plan('20000000-0000-0000-0000-0000000000c1', 0, '{"max_per_table": 10}'::jsonb),
  1, 'the plan is then saved as usual');
select ok((select count_pending from public.seating_plans), 'saving the plan keeps the rule');

reset role;
select pg_temp.act_as('c3');
set local role authenticated;
update public.seating_plans set count_maybe = true;
select is_empty($$select 1 from public.seating_plans$$, 'an outsider does not see the rule');
select throws_ok(
  $$insert into public.seating_plans (wedding_id, count_maybe) values ('20000000-0000-0000-0000-0000000000c1', true)
    on conflict (wedding_id) do update set count_maybe = excluded.count_maybe$$,
  '42501', null, 'an outsider cannot set it');

reset role;
select ok((select not count_maybe from public.seating_plans where wedding_id = '20000000-0000-0000-0000-0000000000c1'), 'the outsider changed nothing');

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select count_pending from public.seating_plans$$, '42501', null, 'a signed-out visitor cannot read it');

reset role;
select * from finish();
rollback;
