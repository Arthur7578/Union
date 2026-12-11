begin;

-- The wedding's dates come from its programme (20261209160000): each moment
-- has a day, the wedding runs from the earliest to the latest, guests get the
-- range from the RPCs, organisers through first_day / last_day.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000d1', 'dates-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000d2', 'dates-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-0000000000d1', 'Alex', 'Sam', 'datesa'),
  ('20000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d1', 'Kim', 'Lee', 'datesb'),
  ('20000000-0000-0000-0000-0000000000d3', '10000000-0000-0000-0000-0000000000d1', 'Noa', 'Eli', 'datesc');

-- A: three days, entered out of order. B: one day, two moments. C: no programme.
insert into public.guest_page_moments (wedding_id, day, starts_at, title)
values
  ('20000000-0000-0000-0000-0000000000d1', '2027-06-12', '16:30', '{"en": "Ceremony"}'),
  ('20000000-0000-0000-0000-0000000000d1', '2027-06-13', '11:00', '{"en": "Brunch"}'),
  ('20000000-0000-0000-0000-0000000000d1', '2027-06-11', '19:00', '{"en": "Opening"}'),
  ('20000000-0000-0000-0000-0000000000d2', '2027-09-04', '15:00', '{"en": "Ceremony"}'),
  ('20000000-0000-0000-0000-0000000000d2', '2027-09-04', '20:00', '{"en": "Dinner"}');

insert into public.guests (id, wedding_id, invite_token, first_name)
values
  ('30000000-0000-0000-0000-0000000000d1', '20000000-0000-0000-0000-0000000000d1', '40000000-0000-0000-0000-0000000000d1', 'Range'),
  ('30000000-0000-0000-0000-0000000000d2', '20000000-0000-0000-0000-0000000000d2', '40000000-0000-0000-0000-0000000000d2', 'Single'),
  ('30000000-0000-0000-0000-0000000000d3', '20000000-0000-0000-0000-0000000000d3', '40000000-0000-0000-0000-0000000000d3', 'Nothing');

-- ---------- the old columns are gone ----------

select hasnt_column('public', 'weddings', 'event_date', 'weddings has no event_date any more');
select hasnt_column('public', 'weddings', 'event_end_date', 'weddings has no event_end_date any more');
select hasnt_column('public', 'guest_page_moments', 'day_offset', 'moments have no day_offset any more');

-- ---------- what guests read ----------

select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000d1') -> 'wedding' ->> 'first_day'
    || ' / ' || (public.get_invitation('40000000-0000-0000-0000-0000000000d1') -> 'wedding' ->> 'last_day'),
  '2027-06-11 / 2027-06-13',
  'the invitation runs from the first moment''s day to the last'
);

select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000d2') -> 'wedding' ->> 'first_day'
    || ' / ' || (public.get_invitation('40000000-0000-0000-0000-0000000000d2') -> 'wedding' ->> 'last_day'),
  '2027-09-04 / 2027-09-04',
  'a single-day wedding starts and ends the same day'
);

select ok(
  (public.get_invitation('40000000-0000-0000-0000-0000000000d3') -> 'wedding' ->> 'first_day') is null
  and (public.get_invitation('40000000-0000-0000-0000-0000000000d3') -> 'wedding' ->> 'last_day') is null,
  'no programme, no dates yet'
);

select ok(
  not (public.get_invitation('40000000-0000-0000-0000-0000000000d1') -> 'wedding') ?| array['event_date', 'event_end_date'],
  'the invitation no longer sends event_date or event_end_date'
);

select is(
  public.get_wedding_by_join_code('datesa') ->> 'first_day'
    || ' / ' || (public.get_wedding_by_join_code('datesa') ->> 'last_day'),
  '2027-06-11 / 2027-06-13',
  'the group link carries the same range'
);

select is(
  (select array_agg(m ->> 'day' order by ord) from jsonb_array_elements(
    public.get_guest_page('40000000-0000-0000-0000-0000000000d1') -> 'moments'
  ) with ordinality as t(m, ord)),
  array['2027-06-11', '2027-06-12', '2027-06-13'],
  'the guest page sends each moment''s day, in order'
);

select ok(
  position('event_date' in pg_get_functiondef('public.get_guest_access_options(text,text)'::regprocedure)) = 0,
  'guest access options no longer read event_date'
);

-- ---------- who can call first_day / last_day ----------

select ok(
  not has_function_privilege('anon', 'public.first_day(public.weddings)', 'execute')
  and not has_function_privilege('anon', 'public.last_day(public.weddings)', 'execute'),
  'signed-out visitors cannot call first_day or last_day'
);

-- The hosted project gives authenticated its table privileges on public by
-- default (Supabase's defaults, not a migration); a database built from the
-- migrations alone lacks them (apps/web/e2e/support/grants.sql). Grant the
-- same here, inside this rolled-back transaction, so row-level security is
-- what decides, as in production.
grant select on public.weddings to authenticated;
grant select, update on public.guest_page_moments to authenticated;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000d1", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000d1';
set local role authenticated;

select is(
  (select public.first_day(w) || ' / ' || public.last_day(w) from public.weddings w where w.id = '20000000-0000-0000-0000-0000000000d1'),
  '2027-06-11 / 2027-06-13',
  'the organiser reads their range'
);

select lives_ok(
  $$update public.guest_page_moments set day = '2027-06-10'
    where wedding_id = '20000000-0000-0000-0000-0000000000d1' and title ->> 'en' = 'Opening'$$,
  'the organiser moves a moment'
);

select is(
  (select public.first_day(w) from public.weddings w where w.id = '20000000-0000-0000-0000-0000000000d1'),
  '2027-06-10'::date,
  'moving the first moment moves the wedding''s first day'
);

reset role;

-- The outsider cannot see wedding A's row, so hand first_day the row itself:
-- it runs as the caller, and the moments' policy hides A's programme.
create temp table wedding_a on commit drop as
  select * from public.weddings where id = '20000000-0000-0000-0000-0000000000d1';
grant select on wedding_a to authenticated;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000d2", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000d2';
set local role authenticated;

select is(
  (select public.first_day(row(w.*)::public.weddings) || ' / ' || public.last_day(row(w.*)::public.weddings) from wedding_a w),
  null,
  'another couple learns nothing from first_day / last_day'
);

select is(
  (select count(*) from public.weddings where id = '20000000-0000-0000-0000-0000000000d1'),
  0::bigint,
  'and cannot read the wedding itself'
);

reset role;

select * from finish();
rollback;
