begin;

-- Removing a guest leaves a line in the activity (20270105090000), when a
-- person did it: not a merge, not the wedding going, not someone refused.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000f1', 'removed-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000f2', 'removed-helper@example.test'),
  ('10000000-0000-0000-0000-0000000000f3', 'removed-outsider@example.test');
update public.profiles set full_name = null where id = '10000000-0000-0000-0000-0000000000f1';
update public.profiles set full_name = 'Maya' where id = '10000000-0000-0000-0000-0000000000f2';
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Alex', 'Sam');
insert into public.wedding_collaborators (wedding_id, email, user_id, status) values
  ('20000000-0000-0000-0000-0000000000f1', 'removed-helper@example.test', '10000000-0000-0000-0000-0000000000f2', 'active');
insert into public.guests (id, wedding_id, first_name, last_name) values
  ('30000000-0000-0000-0000-0000000000f1', '20000000-0000-0000-0000-0000000000f1', 'Ada', 'Martin'),
  ('30000000-0000-0000-0000-0000000000f2', '20000000-0000-0000-0000-0000000000f1', 'Bo', null),
  ('30000000-0000-0000-0000-0000000000f3', '20000000-0000-0000-0000-0000000000f1', 'Cy', null),
  ('30000000-0000-0000-0000-0000000000f4', '20000000-0000-0000-0000-0000000000f1', 'Cy', 'Double');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select, insert, update, delete on public.guests, public.weddings to authenticated;

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.removed() returns table (who text, what jsonb, words text) language sql security definer as $$
  select actor_label, action_data, action_text from public.activity_log
  where wedding_id = '20000000-0000-0000-0000-0000000000f1' and action_key = 'guest_removed' order by action_text;
$$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;

select pg_temp.act_as('f3');
delete from public.guests where id = '30000000-0000-0000-0000-0000000000f1';
select is_empty($$select * from pg_temp.removed()$$, 'an outsider removes nobody, and nothing is logged');

select pg_temp.act_as('f1');
delete from public.guests where id = '30000000-0000-0000-0000-0000000000f1';
select results_eq($$select * from pg_temp.removed()$$,
  $$values ('Alex'::text, '{"guest_name": "Ada Martin"}'::jsonb, 'removed Ada Martin from the guest list'::text)$$,
  'the owner removes a guest: the line says who and whom');

select pg_temp.act_as('f2');
delete from public.guests where id = '30000000-0000-0000-0000-0000000000f2';
select is((select who from pg_temp.removed() where what ->> 'guest_name' = 'Bo'), 'Maya', 'a co-organiser is named for theirs');

select pg_temp.act_as('f1');
select lives_ok($$select public.owner_merge_guests('30000000-0000-0000-0000-0000000000f4', '30000000-0000-0000-0000-0000000000f3')$$, 'two guests are merged');
select is((select count(*)::int from public.guests where wedding_id = '20000000-0000-0000-0000-0000000000f1'), 1, 'the duplicate is gone');
select is((select count(*)::int from pg_temp.removed()), 2, 'a merge is not logged as a removal');

select lives_ok($$delete from public.weddings where id = '20000000-0000-0000-0000-0000000000f1'$$, 'a wedding with guests can still be deleted');
reset role;
select is((select count(*)::int from public.activity_log where wedding_id = '20000000-0000-0000-0000-0000000000f1'), 0, 'and leaves no activity behind');

select * from finish();
rollback;
