begin;

-- Who may save "how much Union does on its own" (weddings.autonomy), the
-- setting on You › Union (/account/union, PR #143). The browser test of that
-- page runs on a fake Supabase without row-level security; this checks the
-- real policies: the owner and an active co-organiser can change it, someone
-- outside the wedding and a signed-out visitor cannot.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000a1', 'autonomy-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000a2', 'autonomy-co@example.test'),
  ('10000000-0000-0000-0000-0000000000a3', 'autonomy-stranger@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000a1', 'Alex', 'Sam', 'autoa1');

insert into public.wedding_collaborators (wedding_id, email, user_id, status, joined_at)
values ('20000000-0000-0000-0000-0000000000a1', 'autonomy-co@example.test',
        '10000000-0000-0000-0000-0000000000a2', 'active', now());

-- The hosted project gives authenticated its table privileges on public by
-- default (Supabase's defaults, not a migration); a database built from the
-- migrations alone lacks them (apps/web/e2e/support/grants.sql). Grant the
-- same here, inside this rolled-back transaction, so row-level security is
-- what decides, as in production.
grant select, update on public.weddings to authenticated;

create temp table autonomy_writes (label text not null, rows_changed int not null);
grant all on autonomy_writes to authenticated;

set local role authenticated;

-- The owner.
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000a1", "role": "authenticated", "email": "autonomy-owner@example.test"}';
with u as (
  update public.weddings set autonomy = 'suggest'
  where id = '20000000-0000-0000-0000-0000000000a1' returning 1
)
insert into autonomy_writes select 'owner', count(*) from u;

-- An active co-organiser.
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000a2", "role": "authenticated", "email": "autonomy-co@example.test"}';
with u as (
  update public.weddings set autonomy = 'auto'
  where id = '20000000-0000-0000-0000-0000000000a1' returning 1
)
insert into autonomy_writes select 'co-organiser', count(*) from u;

-- Someone with an account but no part in this wedding.
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000a3", "role": "authenticated", "email": "autonomy-stranger@example.test"}';
with u as (
  update public.weddings set autonomy = 'ask'
  where id = '20000000-0000-0000-0000-0000000000a1' returning 1
)
insert into autonomy_writes select 'stranger', count(*) from u;

reset role;

select is((select rows_changed from autonomy_writes where label = 'owner'), 1, 'the owner can save the autonomy level');
select is((select rows_changed from autonomy_writes where label = 'co-organiser'), 1, 'an active co-organiser can save it too');
select is((select rows_changed from autonomy_writes where label = 'stranger'), 0, 'someone outside the wedding changes nothing');
select is(
  (select autonomy from public.weddings where id = '20000000-0000-0000-0000-0000000000a1'),
  'auto',
  'the co-organiser''s level is the one kept'
);

select is(
  (select count(*)::int from public.activity_log
   where wedding_id = '20000000-0000-0000-0000-0000000000a1' and action_key = 'autonomy_changed'),
  2,
  'each saved change is in the activity, the refused one is not'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000a1", "role": "authenticated", "email": "autonomy-owner@example.test"}';
select throws_ok(
  $$update public.weddings set autonomy = 'whenever' where id = '20000000-0000-0000-0000-0000000000a1'$$,
  '23514',
  null,
  'only the three known levels are accepted'
);
reset role;

set local role anon;
select throws_ok(
  $$update public.weddings set autonomy = 'ask' where id = '20000000-0000-0000-0000-0000000000a1'$$,
  '42501',
  null,
  'a signed-out visitor cannot reach the table at all'
);
reset role;

select is(
  (select autonomy from public.weddings where id = '20000000-0000-0000-0000-0000000000a1'),
  'auto',
  'and the level is unchanged after both refusals'
);

select * from finish();
rollback;
