begin;

-- An invitation to co-organise gives access to the wedding once it is
-- accepted, not while it is pending (issue #150). Checked for reading and
-- writing the wedding and its guests, then again after accepting.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(15);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000150', 'pi-owner@example.test'),
  ('10000000-0000-0000-0000-000000000151', 'pi-invited@example.test'),
  ('10000000-0000-0000-0000-000000000152', 'pi-active@example.test'),
  ('10000000-0000-0000-0000-000000000153', 'pi-new-address@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values ('20000000-0000-0000-0000-000000000150', '10000000-0000-0000-0000-000000000150', 'Alex', 'Sam', 'pi150a');

insert into public.guests (id, wedding_id, first_name)
values ('30000000-0000-0000-0000-000000000150', '20000000-0000-0000-0000-000000000150', 'Robin');

insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at)
values
  ('20000000-0000-0000-0000-000000000150', 'PI-Invited@example.test', null, 'pending', null),
  ('20000000-0000-0000-0000-000000000150', 'pi-active@example.test',
   '10000000-0000-0000-0000-000000000152', 'active', now()),
  -- Joined with an address they no longer use: the account is what counts.
  ('20000000-0000-0000-0000-000000000150', 'pi-old-address@example.test',
   '10000000-0000-0000-0000-000000000153', 'active', now());

-- As in production, where these privileges come from Supabase's defaults, so
-- that row-level security is what decides (see wedding_autonomy_access).
grant select, update on public.weddings to authenticated;
grant select, insert, update, delete on public.guests to authenticated;
grant select, insert, delete on public.wedding_collaborators to authenticated;

set local role authenticated;

-- ---------- invited, not accepted yet ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000151", "role": "authenticated", "email": "pi-invited@example.test"}';

select is_empty(
  $$select 1 from public.weddings where id = '20000000-0000-0000-0000-000000000150'$$,
  'a pending invitee cannot read the wedding'
);
select is_empty(
  $$select 1 from public.guests where wedding_id = '20000000-0000-0000-0000-000000000150'$$,
  'nor its guests'
);
select is_empty(
  $$update public.weddings set autonomy = 'auto' where id = '20000000-0000-0000-0000-000000000150' returning 1$$,
  'nor change the wedding'
);
select throws_ok(
  $$insert into public.guests (wedding_id, first_name) values ('20000000-0000-0000-0000-000000000150', 'Intruder')$$,
  '42501', null,
  'nor add a guest'
);
select throws_ok(
  $$insert into public.wedding_collaborators (wedding_id, email) values ('20000000-0000-0000-0000-000000000150', 'pi-friend@example.test')$$,
  '42501', null,
  'nor invite someone else'
);
select is(
  (select count(*)::int from public.list_collaborators('20000000-0000-0000-0000-000000000150')),
  0,
  'nor list the team'
);
select is(
  (select array_agg(lower(email)) from public.wedding_collaborators
   where wedding_id = '20000000-0000-0000-0000-000000000150'),
  array['pi-invited@example.test'],
  'they can still read their own invitation, and only that one'
);

-- ---------- once accepted ----------
select lives_ok($$select public.accept_pending_invites()$$, 'they can accept it');
select is(
  (select count(*)::int from public.weddings where id = '20000000-0000-0000-0000-000000000150'),
  1,
  'once accepted, they read the wedding'
);
select is(
  (select count(*)::int from public.guests where wedding_id = '20000000-0000-0000-0000-000000000150'),
  1,
  'and its guests'
);
select isnt_empty(
  $$update public.weddings set autonomy = 'auto' where id = '20000000-0000-0000-0000-000000000150' returning 1$$,
  'and can change the wedding'
);

-- ---------- everyone who already had access keeps it ----------
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000150", "role": "authenticated", "email": "pi-owner@example.test"}';
select is(
  (select count(*)::int from public.guests where wedding_id = '20000000-0000-0000-0000-000000000150'),
  1,
  'the owner still reads the guests'
);
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000152", "role": "authenticated", "email": "pi-active@example.test"}';
select is(
  (select count(*)::int from public.guests where wedding_id = '20000000-0000-0000-0000-000000000150'),
  1,
  'an active co-organiser too'
);
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000153", "role": "authenticated", "email": "pi-new-address@example.test"}';
select is(
  (select count(*)::int from public.guests where wedding_id = '20000000-0000-0000-0000-000000000150'),
  1,
  'and one whose account address changed since they joined'
);

-- Someone else who later signs in with the address a co-organiser left.
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000159", "role": "authenticated", "email": "pi-old-address@example.test"}';
select is_empty(
  $$select 1 from public.weddings where id = '20000000-0000-0000-0000-000000000150'$$,
  'the address of a co-organiser does not open the wedding to another account'
);

reset role;

select * from finish();
rollback;
