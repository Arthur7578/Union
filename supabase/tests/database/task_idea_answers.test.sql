begin;

-- Answers to suggested tasks (20261228100000): what is stored, and who can reach it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000e1', 'ideas-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'ideas-co@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'ideas-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two) values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-0000000000e3', '10000000-0000-0000-0000-0000000000e3', 'Other', 'Couple');
insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at) values
  ('20000000-0000-0000-0000-0000000000e1', 'ideas-co@example.test', '10000000-0000-0000-0000-0000000000e2', 'active', now());

create function pg_temp.act_as(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '10000000-0000-0000-0000-0000000000' || p, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000' || p, true);
$$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.act_as('e1');
set local role authenticated;
select lives_ok(
  $$insert into public.task_idea_answers (wedding_id, idea, answer) values
      ('20000000-0000-0000-0000-0000000000e1', 'music', 'dismissed'), ('20000000-0000-0000-0000-0000000000e1', 'rain_plan', 'added')$$,
  'the owner answers suggestions');
select lives_ok(
  $$insert into public.task_idea_answers (wedding_id, idea, answer) values ('20000000-0000-0000-0000-0000000000e1', 'music', 'added')
      on conflict (wedding_id, idea) do update set answer = excluded.answer$$,
  'answering again replaces the answer');
select throws_ok(
  $$insert into public.task_idea_answers (wedding_id, idea, answer) values ('20000000-0000-0000-0000-0000000000e1', 'photo', 'maybe')$$,
  '23514', null, 'an unknown answer is refused');
select throws_ok(
  $$insert into public.task_idea_answers (wedding_id, idea, answer) values ('20000000-0000-0000-0000-0000000000e1', 'Not a code', 'added')$$,
  '23514', null, 'and a suggestion that is not a code');
select throws_ok(
  $$insert into public.task_idea_answers (wedding_id, idea, answer) values ('20000000-0000-0000-0000-0000000000e3', 'music', 'added')$$,
  '42501', null, 'and an answer for another wedding');

reset role;
select pg_temp.act_as('e2');
set local role authenticated;
select is((select answer from public.task_idea_answers where idea = 'music'), 'added', 'a co-organiser sees the answers');
delete from public.task_idea_answers where idea = 'music';
select is((select count(*)::int from public.task_idea_answers), 1, 'and can take one back');

reset role;
select pg_temp.act_as('e3');
set local role authenticated;
select is_empty($$select 1 from public.task_idea_answers$$, 'another couple sees nothing');
delete from public.task_idea_answers;
update public.task_idea_answers set answer = 'dismissed';
reset role;
select is((select string_agg(idea || ':' || answer, ',') from public.task_idea_answers), 'rain_plan:added', 'and changes nothing');

set local role anon;
select throws_ok($$select 1 from public.task_idea_answers$$, '42501', null, 'a signed-out visitor cannot read them');
select throws_ok(
  $$insert into public.task_idea_answers (wedding_id, idea, answer) values ('20000000-0000-0000-0000-0000000000e1', 'cake', 'added')$$,
  '42501', null, 'nor answer');

reset role;
delete from public.weddings where id = '20000000-0000-0000-0000-0000000000e1';
select is_empty($$select 1 from public.task_idea_answers$$, 'deleting a wedding deletes its answers');

select * from finish();
rollback;
