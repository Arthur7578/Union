begin;

-- get_wedding_owner (20261209140000): the owner's name and email on the Team
-- page. The owner and a co-organiser of the wedding read them; someone outside
-- the wedding gets no row, and a signed-out visitor cannot call it at all.
-- get_wedding_owner_name (20261209120000), which it replaces, is gone.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000b1', 'owner-name-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000b2', 'owner-name-co@example.test'),
  ('10000000-0000-0000-0000-0000000000b3', 'owner-name-stranger@example.test'),
  ('10000000-0000-0000-0000-0000000000b4', 'owner-noname@example.test');

-- A trigger may already have made the profiles; set the names either way.
insert into public.profiles (id, full_name)
values
  ('10000000-0000-0000-0000-0000000000b1', 'Alex Martin'),
  ('10000000-0000-0000-0000-0000000000b4', '  ')
on conflict (id) do update set full_name = excluded.full_name;

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Sam', 'Alex', 'ownb1'),
  ('20000000-0000-0000-0000-0000000000b4', '10000000-0000-0000-0000-0000000000b4', 'Jo', 'Kim', 'ownb4');

insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at)
values
  ('20000000-0000-0000-0000-0000000000b1', 'owner-name-co@example.test',
   '10000000-0000-0000-0000-0000000000b2', 'active', now()),
  ('20000000-0000-0000-0000-0000000000b4', 'owner-name-co@example.test',
   '10000000-0000-0000-0000-0000000000b2', 'active', now());

set local role authenticated;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000b1", "role": "authenticated", "email": "owner-name-owner@example.test"}';
select results_eq(
  $$select full_name, email from public.get_wedding_owner('20000000-0000-0000-0000-0000000000b1')$$,
  $$values ('Alex Martin'::text, 'owner-name-owner@example.test'::text)$$,
  'the owner reads their own name and email'
);

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000b2", "role": "authenticated", "email": "owner-name-co@example.test"}';
select results_eq(
  $$select full_name, email from public.get_wedding_owner('20000000-0000-0000-0000-0000000000b1')$$,
  $$values ('Alex Martin'::text, 'owner-name-owner@example.test'::text)$$,
  'a co-organiser reads the owner''s name and email, not partner_one'
);
select results_eq(
  $$select full_name, email from public.get_wedding_owner('20000000-0000-0000-0000-0000000000b4')$$,
  $$values (null::text, 'owner-noname@example.test'::text)$$,
  'a blank owner name comes back as null, the email still comes'
);

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000b3", "role": "authenticated", "email": "owner-name-stranger@example.test"}';
select is_empty(
  $$select * from public.get_wedding_owner('20000000-0000-0000-0000-0000000000b1')$$,
  'someone outside the wedding gets nothing'
);

reset role;

select ok(
  not has_function_privilege('anon', 'public.get_wedding_owner(uuid)', 'execute'),
  'a signed-out visitor cannot call it'
);
select ok(
  not has_function_privilege('public', 'public.get_wedding_owner(uuid)', 'execute'),
  'nor can PUBLIC'
);
select ok(
  has_function_privilege('authenticated', 'public.get_wedding_owner(uuid)', 'execute'),
  'a signed-in organiser can'
);
select hasnt_function('public', 'get_wedding_owner_name', array['uuid'], 'get_wedding_owner_name is gone');

select * from finish();
rollback;
