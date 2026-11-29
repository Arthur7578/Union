begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email)
values ('10000000-0000-0000-0000-0000000000e1', 'end-date-owner@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code, event_date, event_end_date)
values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'endda1', '2027-06-11', '2027-06-13'),
  ('20000000-0000-0000-0000-0000000000e2', '10000000-0000-0000-0000-0000000000e1', 'Kim', 'Lee',  'endda2', '2027-06-11', null);

insert into public.guests (id, wedding_id, invite_token, first_name)
values
  ('30000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-0000000000e1', 'Range'),
  ('30000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e2', '40000000-0000-0000-0000-0000000000e2', 'Single');

select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000e1') #>> '{wedding,event_end_date}',
  '2027-06-13',
  'the invitation carries the last day'
);

select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000e2') #>> '{wedding,event_end_date}',
  null,
  'a single-day wedding sends no end date'
);

select is(
  public.get_wedding_by_join_code('endda1') ->> 'event_end_date',
  '2027-06-13',
  'the group link carries it too'
);

select is(
  public.get_wedding_by_join_code('endda2') ->> 'event_end_date',
  null,
  'group link, single day: null'
);

select throws_ok(
  $$update public.weddings set event_end_date = '2027-06-10' where id = '20000000-0000-0000-0000-0000000000e1'$$,
  '23514',
  null,
  'the last day cannot be before the first'
);

select throws_ok(
  $$update public.weddings set event_date = null where id = '20000000-0000-0000-0000-0000000000e1'$$,
  '23514',
  null,
  'a last day needs a first day'
);

select lives_ok(
  $$update public.weddings set event_end_date = event_date where id = '20000000-0000-0000-0000-0000000000e1'$$,
  'the same day is accepted'
);

select ok(
  has_function_privilege('anon', 'public.get_wedding_by_join_code(text)', 'execute')
  and has_function_privilege('anon', 'public.get_invitation(uuid)', 'execute'),
  'guests can still read both'
);

select * from finish();
rollback;
