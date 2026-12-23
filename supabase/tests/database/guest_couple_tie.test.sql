begin;

-- A guest's family tie to the couple (20261224090000): the wedding's team
-- sets it beside the role, it is whole or absent, a merge keeps it, and
-- nobody else can read or change it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000d1', 'tie-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000d3', 'tie-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'Alex', 'Sam');
insert into public.guests (id, wedding_id, first_name, role, couple_tie, couple_tie_to) values
  ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 'Ada', 'Witness', null, null),
  ('30000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', 'Bo', null, null, null),
  ('30000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d1', 'Bo', null, 'parent', 'two'),
  ('30000000-0000-0000-0000-0000000000d4', '20000000-0000-0000-0000-0000000000d1', 'Bo', null, 'family', 'both');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.weddings to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('d1');
set local role authenticated;
select lives_ok(
  $$update public.guests set couple_tie = 'sibling', couple_tie_to = 'one' where id = '30000000-0000-0000-0000-0000000000d1'$$,
  'the owner says a witness is also a sibling');
select results_eq(
  $$select role, couple_tie, couple_tie_to from public.guests where id = '30000000-0000-0000-0000-0000000000d1'$$,
  $$values ('Witness', 'sibling', 'one')$$, 'the role is untouched');
select throws_ok($$update public.guests set couple_tie = 'boss' where id = '30000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'an unknown tie is refused');
select throws_ok($$update public.guests set couple_tie_to = 'three' where id = '30000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'an unknown partner is refused');
select throws_ok($$update public.guests set couple_tie_to = null where id = '30000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'a tie to nobody is refused');
select throws_ok($$update public.guests set couple_tie = null where id = '30000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'a partner without a tie is refused');

reset role;
select public._merge_guests('30000000-0000-0000-0000-0000000000d3', '30000000-0000-0000-0000-0000000000d2');
select results_eq(
  $$select couple_tie, couple_tie_to from public.guests where id = '30000000-0000-0000-0000-0000000000d2'$$,
  $$values ('parent', 'two')$$, 'a merge fills the tie the kept guest lacks');
select public._merge_guests('30000000-0000-0000-0000-0000000000d4', '30000000-0000-0000-0000-0000000000d2');
select results_eq(
  $$select couple_tie, couple_tie_to from public.guests where id = '30000000-0000-0000-0000-0000000000d2'$$,
  $$values ('parent', 'two')$$, 'and keeps the one they have, whole');
select ok(not has_function_privilege('authenticated', 'public._merge_guests(uuid, uuid)', 'execute'), 'the merge helper stays closed to clients');

select pg_temp.act_as('d3');
set local role authenticated;
update public.guests set couple_tie = 'parent';
select is_empty($$select couple_tie from public.guests$$, 'an outsider does not see it');

reset role;
select is((select couple_tie from public.guests where id = '30000000-0000-0000-0000-0000000000d1'), 'sibling', 'the outsider changed nothing');

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;
select throws_ok($$select couple_tie from public.guests$$, '42501', null, 'a signed-out visitor cannot read it');

reset role;
select * from finish();
rollback;
