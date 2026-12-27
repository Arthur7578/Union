begin;

-- Tasks (20261228090000): what a task may hold, and who can reach it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(22);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000d1', 'tasks-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000d2', 'tasks-co@example.test'),
  ('10000000-0000-0000-0000-0000000000d3', 'tasks-outsider@example.test'),
  ('10000000-0000-0000-0000-0000000000d4', 'tasks-invited@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000d3', '10000000-0000-0000-0000-0000000000d3', 'Other', 'Couple');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000d1', 'tasks-co@example.test', '10000000-0000-0000-0000-0000000000d2', 'active', now());
insert into public.wedding_collaborators (wedding_id, email, status) values
  ('20000000-0000-0000-0000-0000000000d1', 'tasks-invited@example.test', 'pending');
insert into public.tasks (id, wedding_id, title) values
  ('30000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d3', 'Task of the other couple');

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ---------- the owner ----------
select pg_temp.act_as('d1');
set local role authenticated;
select lives_ok(
  $$insert into public.tasks (id, wedding_id, title) values ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', 'Is there a plug near the stage?')$$,
  'a point to check needs only its line');
select results_eq(
  $$select status, priority, due_on, owner_name from public.tasks where id = '30000000-0000-0000-0000-0000000000d1'$$,
  $$values ('todo', 'normal', null::date, null::text)$$,
  'it starts to do, at normal priority, with no date and no owner');
select lives_ok(
  $$insert into public.tasks (id, wedding_id, title, due_on, owner_name, status, priority, category, note) values
      ('30000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d1', 'Book the van', '2027-03-12', 'A friend', 'waiting', 'high', 'Transport', 'Two seats')$$,
  'a full task, for someone with no account');
select is((select count(*)::int from public.tasks), 2, 'the owner sees their own tasks only');
update public.tasks set status = 'done' where id = '30000000-0000-0000-0000-0000000000d2';
select is((select status from public.tasks where id = '30000000-0000-0000-0000-0000000000d2'), 'done', 'marks one done');

-- ---------- what is refused ----------
select throws_ok(
  $$insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000d1', '  ')$$,
  '23514', null, 'a task without a title');
select throws_ok(
  $$insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000d1', repeat('x', 201))$$,
  '23514', null, 'a title that is too long');
select throws_ok(
  $$update public.tasks set status = 'late' where id = '30000000-0000-0000-0000-0000000000d1'$$,
  '23514', null, 'an unknown status');
select throws_ok(
  $$update public.tasks set priority = 'urgent' where id = '30000000-0000-0000-0000-0000000000d1'$$,
  '23514', null, 'an unknown priority');
select throws_ok(
  $$update public.tasks set owner_name = ' ' where id = '30000000-0000-0000-0000-0000000000d1'$$,
  '23514', null, 'a blank owner: no owner is null');
select throws_ok(
  $$insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000d3', 'Intruder')$$,
  '42501', null, 'a task in another wedding');
select throws_ok(
  $$update public.tasks set wedding_id = '20000000-0000-0000-0000-0000000000d3' where id = '30000000-0000-0000-0000-0000000000d1'$$,
  '42501', null, 'moving a task to another wedding');

-- ---------- a co-organiser ----------
reset role;
select pg_temp.act_as('d2');
set local role authenticated;
select is((select count(*)::int from public.tasks), 2, 'an active co-organiser sees the tasks');
update public.tasks set status = 'doing' where id = '30000000-0000-0000-0000-0000000000d1';
select is((select status from public.tasks where id = '30000000-0000-0000-0000-0000000000d1'), 'doing', 'and changes one');

-- ---------- someone else ----------
reset role;
select pg_temp.act_as('d3');
set local role authenticated;
select is((select string_agg(title, ',') from public.tasks), 'Task of the other couple', 'another couple sees only theirs');
update public.tasks set title = 'Taken' where wedding_id = '20000000-0000-0000-0000-0000000000d1';
delete from public.tasks where wedding_id = '20000000-0000-0000-0000-0000000000d1';
reset role;
select is(
  (select count(*)::int from public.tasks where wedding_id = '20000000-0000-0000-0000-0000000000d1' and title <> 'Taken'), 2,
  'and can neither change nor delete these');

-- ---------- invited, not joined yet ----------
select pg_temp.act_as('d4');
set local role authenticated;
select is_empty($$select 1 from public.tasks$$, 'someone only invited sees nothing');

-- ---------- signed out ----------
reset role;
set local role anon;
select throws_ok($$select 1 from public.tasks$$, '42501', null, 'a signed-out visitor cannot read tasks');
select throws_ok(
  $$insert into public.tasks (wedding_id, title) values ('20000000-0000-0000-0000-0000000000d1', 'x')$$,
  '42501', null, 'nor add one');

-- ---------- deleting ----------
reset role;
select pg_temp.act_as('d1');
set local role authenticated;
select lives_ok(
  $$delete from public.tasks where id = '30000000-0000-0000-0000-0000000000d2'$$, 'the owner deletes a task');
select is((select count(*)::int from public.tasks), 1, 'and it is gone');
reset role;
delete from public.weddings where id = '20000000-0000-0000-0000-0000000000d1';
select is_empty(
  $$select 1 from public.tasks where wedding_id = '20000000-0000-0000-0000-0000000000d1'$$,
  'deleting a wedding deletes its tasks');

select * from finish();
rollback;
