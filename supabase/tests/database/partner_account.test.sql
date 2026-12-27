begin;

-- Which co-organiser is the owner's partner (20261226120000, 20261226130000):
-- said by anyone on the team, among this wedding's co-organisers, and undone by removing them.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(19);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000f1', 'pa-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000f2', 'pa-partner@example.test'),
  ('10000000-0000-0000-0000-0000000000f3', 'pa-helper@example.test'),
  ('10000000-0000-0000-0000-0000000000f4', 'pa-outsider@example.test');
update public.profiles set full_name = null where id::text like '10000000-0000-0000-0000-0000000000f%';
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000f4', '10000000-0000-0000-0000-0000000000f4', 'Kim', 'Lou');
insert into public.wedding_collaborators (id, wedding_id, email, user_id, status) values
  ('60000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'pa-partner@example.test', '10000000-0000-0000-0000-0000000000f2', 'active'),
  ('60000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f1', 'pa-helper@example.test', '10000000-0000-0000-0000-0000000000f3', 'active'),
  ('60000000-0000-0000-0000-0000000000f5', '20000000-0000-0000-0000-0000000000f1', 'pa-pending@example.test', null, 'pending'),
  ('60000000-0000-0000-0000-0000000000f4', '20000000-0000-0000-0000-0000000000f4', 'pa-other@example.test', null, 'pending');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.weddings, public.seating_tables to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;
create function pg_temp.link(p text) returns text language sql as $$
  select format('update public.weddings set partner_collaborator_id = %s where id = ''20000000-0000-0000-0000-0000000000f1''',
    coalesce(quote_literal('60000000-0000-0000-0000-0000000000' || p), 'null'));
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('f2');
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000f1'), 'pa-partner@example.test',
  'a co-organiser nobody linked is not named after the owner');
set local role authenticated;
select lives_ok(pg_temp.link('f3'), 'a co-organiser says who the partner is');
select throws_ok(pg_temp.link('f4'), '23514', null, 'but not someone from another wedding');

reset role;
select is((select partner_collaborator_id::text from public.weddings where id = '20000000-0000-0000-0000-0000000000f1'),
  '60000000-0000-0000-0000-0000000000f3', 'and it is stored');
select pg_temp.act_as('f4');
set local role authenticated;
update public.weddings set partner_collaborator_id = '60000000-0000-0000-0000-0000000000f2' where id = '20000000-0000-0000-0000-0000000000f1';
reset role;
select is((select partner_collaborator_id::text from public.weddings where id = '20000000-0000-0000-0000-0000000000f1'),
  '60000000-0000-0000-0000-0000000000f3', 'someone outside the team changes nothing');

reset role;
select pg_temp.act_as('f1');
set local role authenticated;
select lives_ok(pg_temp.link('f5'), 'the owner links someone who has not joined yet');
select lives_ok(pg_temp.link('f2'), 'and can change who it is');
select throws_ok(pg_temp.link('f4'), '23514', null, 'someone from another wedding is refused');
select lives_ok($$update public.weddings set venue_name = 'Barn' where id = '20000000-0000-0000-0000-0000000000f1'$$, 'the rest of the wedding is saved as before');

reset role;
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000f1'), 'Alex', 'the owner is named by their first name');
select pg_temp.act_as('f2');
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000f1'), 'Sam', 'the partner by theirs');
set local role authenticated;
select lives_ok($$select public.swap_partners('20000000-0000-0000-0000-0000000000f1')$$, 'the partner can swap the order');
select lives_ok(pg_temp.link(null), 'and undo the link');
select lives_ok(pg_temp.link('f2'), 'and set it again');
reset role;
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000f1'), 'Sam', 'and keeps their own name once swapped');
select pg_temp.act_as('f3');
select is(public.current_actor_label('20000000-0000-0000-0000-0000000000f1'), 'pa-helper@example.test', 'another co-organiser is named by their email');

select pg_temp.act_as('f1');
set local role authenticated;
select lives_ok($$delete from public.wedding_collaborators where id = '60000000-0000-0000-0000-0000000000f2'$$, 'the owner removes them from the team');
reset role;
select results_eq(
  $$select partner_collaborator_id, partner_one, partner_two from public.weddings where id = '20000000-0000-0000-0000-0000000000f1'$$,
  $$values (null::uuid, 'Sam'::text, 'Alex'::text)$$, 'the link goes, the names stay');
select ok(not has_function_privilege('authenticated', 'public.guard_wedding_partner()', 'execute'), 'the guard is not callable');

select * from finish();
rollback;
