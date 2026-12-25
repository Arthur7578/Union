begin;

-- Anyone on the team invites (20261226140000) and cancels an invitation
-- (20261226150000); only the owner removes someone who has joined.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'ti-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'ti-planner@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'ti-invited@example.test'),
  ('10000000-0000-0000-0000-0000000000e4', 'ti-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam');
insert into public.wedding_collaborators (wedding_id, email, user_id, status) values
  ('20000000-0000-0000-0000-0000000000e1', 'ti-planner@example.test', '10000000-0000-0000-0000-0000000000e2', 'active'),
  ('20000000-0000-0000-0000-0000000000e1', 'ti-joined@example.test', null, 'active'),
  ('20000000-0000-0000-0000-0000000000e1', 'ti-by-owner@example.test', null, 'pending');

-- Supabase's default privileges, absent from a database built from the
-- migrations alone (see wedding_autonomy_access.test.sql).
grant select on public.weddings to authenticated;

create function pg_temp.act_as(p text, p_email text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated', 'email', p_email)::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
create function pg_temp.invite(p_email text) returns text language sql as $$
  select format('insert into public.wedding_collaborators (wedding_id, email) values (''20000000-0000-0000-0000-0000000000e1'', %L) returning id', p_email);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('e2', 'ti-planner@example.test');
set local role authenticated;
select lives_ok(pg_temp.invite('ti-invited@example.test'), 'a co-organiser invites, and reads the row back');
select throws_ok(
  $$insert into public.wedding_collaborators (wedding_id, email, status) values ('20000000-0000-0000-0000-0000000000e1', 'x@example.test', 'active')$$,
  '42501', null, 'but cannot add someone as already joined');
select throws_ok(
  $$insert into public.wedding_collaborators (wedding_id, email, user_id) values ('20000000-0000-0000-0000-0000000000e1', 'x@example.test', '10000000-0000-0000-0000-0000000000e4')$$,
  '42501', null, 'nor tie the invitation to an account');
select ok(public.invitation_recipient_exists('20000000-0000-0000-0000-0000000000e1', 'ti-invited@example.test'),
  'a co-organiser learns whether the person they invited has an account');
select ok(not public.invitation_recipient_exists('20000000-0000-0000-0000-0000000000e1', 'ti-outsider@example.test'),
  'but nothing about an address nobody invited');
delete from public.wedding_collaborators where email in ('ti-joined@example.test', 'ti-by-owner@example.test');
select is((select count(*)::int from public.wedding_collaborators where email = 'ti-joined@example.test'), 1,
  'a co-organiser cannot remove someone who has joined');
select is((select count(*)::int from public.wedding_collaborators where email = 'ti-by-owner@example.test'), 0,
  'but cancels an invitation, even one they did not send');

reset role;
select is((select count(*)::int from public.activity_log
            where wedding_id = '20000000-0000-0000-0000-0000000000e1' and action_text like '%ti-invited@example.test%'), 1,
  'the activity feed tells the team');

select pg_temp.act_as('e4', 'ti-outsider@example.test');
set local role authenticated;
select throws_ok(pg_temp.invite('ti-outsider@example.test'), '42501', null, 'someone outside the team cannot invite themselves');
select is((select count(*)::int from public.wedding_collaborators), 0, 'nor see the team');
delete from public.wedding_collaborators where wedding_id = '20000000-0000-0000-0000-0000000000e1';
reset role;
select is((select count(*)::int from public.wedding_collaborators where wedding_id = '20000000-0000-0000-0000-0000000000e1'), 3,
  'nor cancel an invitation');
set local role authenticated;
select ok(not public.invitation_recipient_exists('20000000-0000-0000-0000-0000000000e1', 'ti-invited@example.test'),
  'nor ask about its invitations');

reset role;
select pg_temp.act_as('e1', 'ti-owner@example.test');
set local role authenticated;
select lives_ok(pg_temp.invite('ti-other@example.test'), 'the owner still invites');
delete from public.wedding_collaborators where email in ('ti-invited@example.test', 'ti-joined@example.test');
select is((select count(*)::int from public.wedding_collaborators where email = 'ti-joined@example.test'), 0, 'and still removes someone who has joined');
select is((select count(*)::int from public.wedding_collaborators where email = 'ti-invited@example.test'), 0, 'and cancels an invitation');

-- Signing in with an invited address is enough to be on the team
-- (can_access_wedding), so taking the invitation back must close it.
reset role;
select pg_temp.act_as('e3', 'ti-invited@example.test');
set local role authenticated;
select throws_ok(pg_temp.invite('friend@example.test'), '42501', null, 'someone removed from the team can no longer invite');

select * from finish();
rollback;
