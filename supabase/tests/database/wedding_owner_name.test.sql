begin;

-- get_wedding_owner_name (20261209120000): the owner's name on the Team page.
-- The owner and a co-organiser of the wedding read it; someone outside the
-- wedding gets null, and a signed-out visitor cannot call it at all.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(5);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000b1', 'owner-name-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000b2', 'owner-name-co@example.test'),
  ('10000000-0000-0000-0000-0000000000b3', 'owner-name-stranger@example.test');

-- A trigger may already have made the profiles; set the owner's name either way.
insert into public.profiles (id, full_name)
values ('10000000-0000-0000-0000-0000000000b1', 'Alex Martin')
on conflict (id) do update set full_name = excluded.full_name;

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Sam', 'Alex', 'ownb1');

insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at)
values ('20000000-0000-0000-0000-0000000000b1', 'owner-name-co@example.test',
        '10000000-0000-0000-0000-0000000000b2', 'active', now());

set local role authenticated;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000b1", "role": "authenticated", "email": "owner-name-owner@example.test"}';
select is(
  public.get_wedding_owner_name('20000000-0000-0000-0000-0000000000b1'),
  'Alex Martin',
  'the owner reads their own name'
);

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000b2", "role": "authenticated", "email": "owner-name-co@example.test"}';
select is(
  public.get_wedding_owner_name('20000000-0000-0000-0000-0000000000b1'),
  'Alex Martin',
  'a co-organiser reads the owner''s name, not partner_one'
);

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000b3", "role": "authenticated", "email": "owner-name-stranger@example.test"}';
select is(
  public.get_wedding_owner_name('20000000-0000-0000-0000-0000000000b1'),
  null,
  'someone outside the wedding gets nothing'
);

reset role;

select ok(
  not has_function_privilege('anon', 'public.get_wedding_owner_name(uuid)', 'execute'),
  'a signed-out visitor cannot call it'
);
select ok(
  has_function_privilege('authenticated', 'public.get_wedding_owner_name(uuid)', 'execute'),
  'a signed-in organiser can'
);

select * from finish();
rollback;
