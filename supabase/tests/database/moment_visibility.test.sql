begin;

-- One timeline (20261229090000): a moment for organisers only reaches no
-- guest, by any function a link opens, and never sets the wedding's dates;
-- the team writes both kinds; someone else's team neither reads nor writes.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(23);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000e1', 'timeline-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000e2', 'timeline-outsider@example.test'),
  ('10000000-0000-0000-0000-0000000000e3', 'timeline-guest@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-0000000000e1', 'Alex', 'Sam', 'timelinea'),
  ('20000000-0000-0000-0000-0000000000e2', '10000000-0000-0000-0000-0000000000e2', 'Kim', 'Lee', 'timelineb');

insert into public.budget_suppliers (id, wedding_id, name)
values
  ('60000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', 'Canary Caterer'),
  ('60000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e2', 'Other Caterer');

-- The guest has an account, and the same e-mail: signed in, they are still a guest.
insert into public.guests (id, wedding_id, invite_token, first_name, email)
values ('30000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1',
        '40000000-0000-0000-0000-0000000000e1', 'Claire', 'timeline-guest@example.test');

-- Hosted projects give authenticated these by default; a database built from
-- the migrations alone does not. Row-level security is what decides here.
grant select on public.weddings to authenticated;
grant select, insert, update, delete on public.guest_page_moments to authenticated;

-- ---------- the owner writes ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000e1", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000e1';
set local role authenticated;

select lives_ok(
  $$insert into public.guest_page_moments (id, wedding_id, day, starts_at, title)
    values ('70000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-0000000000e1', '2027-06-12', '16:30', '{"en": "Ceremony"}')$$,
  'code that does not know the column still adds a moment'
);

select is(
  (select visibility from public.guest_page_moments where id = '70000000-0000-0000-0000-0000000000e1'),
  'guests',
  'and that moment is in the guests'' programme, as before'
);

select lives_ok(
  $$insert into public.guest_page_moments
      (id, wedding_id, day, starts_at, title, place, note, visibility, duration_minutes, team_note, responsible, supplier_id)
    values
      ('70000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-0000000000e1', '2027-06-10', '08:00',
       '{"en": "Canary setup"}', '{"en": "Canary gate"}', '{"en": "Canary note"}', 'organisers', 120, 'Canary team', 'Canary person',
       '60000000-0000-0000-0000-0000000000e1'),
      ('70000000-0000-0000-0000-0000000000e3', '20000000-0000-0000-0000-0000000000e1', '2027-06-14', null,
       '{"en": "Canary return"}', null, null, 'organisers', null, null, null, null)$$,
  'the owner adds organiser moments, before and after the wedding'
);

select lives_ok(
  $$update public.guest_page_moments
    set duration_minutes = 45, team_note = 'Canary cue', responsible = 'Canary usher', supplier_id = '60000000-0000-0000-0000-0000000000e1'
    where id = '70000000-0000-0000-0000-0000000000e1'$$,
  'a guest moment takes organiser details too'
);

select throws_ok(
  $$update public.guest_page_moments set visibility = 'everyone' where id = '70000000-0000-0000-0000-0000000000e2'$$,
  '23514', null, 'an unknown visibility is refused'
);

select throws_ok(
  $$update public.guest_page_moments set visibility = null where id = '70000000-0000-0000-0000-0000000000e2'$$,
  '23502', null, 'a moment always says who sees it'
);

select throws_ok(
  $$update public.guest_page_moments set duration_minutes = 0 where id = '70000000-0000-0000-0000-0000000000e2'$$,
  '23514', null, 'a duration of nothing is refused'
);

select throws_ok(
  $$update public.guest_page_moments set supplier_id = '60000000-0000-0000-0000-0000000000e2' where id = '70000000-0000-0000-0000-0000000000e2'$$,
  '23503', null, 'another couple''s vendor is refused'
);

select is(
  (select public.first_day(w) || ' / ' || public.last_day(w) from public.weddings w where w.id = '20000000-0000-0000-0000-0000000000e1'),
  '2027-06-12 / 2027-06-12',
  'organiser moments do not stretch the wedding''s dates, for the organiser either'
);

-- ---------- what a guest reaches ----------

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;

select is(
  (select jsonb_agg(m -> 'id') from jsonb_array_elements(public.get_guest_page('40000000-0000-0000-0000-0000000000e1') -> 'moments') m),
  '["70000000-0000-0000-0000-0000000000e1"]'::jsonb,
  'the guest page sends the guests'' moment alone'
);

select is(
  (select array_agg(k order by k) from jsonb_object_keys(public.get_guest_page('40000000-0000-0000-0000-0000000000e1') -> 'moments' -> 0) k),
  array['day', 'day_part', 'icon', 'id', 'note', 'place', 'starts_at', 'title'],
  'and of that moment, nothing written for the organisers'
);

select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000e1') -> 'wedding' ->> 'first_day'
    || ' / ' || (public.get_invitation('40000000-0000-0000-0000-0000000000e1') -> 'wedding' ->> 'last_day'),
  '2027-06-12 / 2027-06-12',
  'the invitation''s dates ignore organiser moments'
);

select is(
  public.get_wedding_by_join_code('timelinea') ->> 'first_day' || ' / ' || (public.get_wedding_by_join_code('timelinea') ->> 'last_day'),
  '2027-06-12 / 2027-06-12',
  'so do the group link''s'
);

select ok(
  (public.get_guest_page('40000000-0000-0000-0000-0000000000e1')::text
    || public.get_invitation('40000000-0000-0000-0000-0000000000e1')::text
    || public.get_wedding_by_join_code('timelinea')::text) !~* 'canary',
  'nothing the organisers wrote for themselves is in any answer'
);

select throws_ok(
  $$select * from public.guest_page_moments$$,
  '42501', null, 'a signed-out visitor cannot read the table'
);

-- The guest, signed in to an account of their own.
set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000e3", "role": "authenticated", "email": "timeline-guest@example.test"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000e3';
set local role authenticated;

select is((select count(*)::int from public.guest_page_moments), 0, 'a signed-in guest reads no moment from the table');

-- ---------- someone else's team ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-0000000000e2", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-0000000000e2';

select is((select count(*)::int from public.guest_page_moments), 0, 'another couple reads no moment');

select throws_ok(
  $$insert into public.guest_page_moments (wedding_id, day, title, visibility)
    values ('20000000-0000-0000-0000-0000000000e1', '2027-06-12', '{"en": "Intruder"}', 'organisers')$$,
  '42501', null, 'nor adds one'
);

update public.guest_page_moments set visibility = 'guests';
reset role;
select is(
  (select count(*)::int from public.guest_page_moments
    where wedding_id = '20000000-0000-0000-0000-0000000000e1' and visibility = 'organisers'),
  2, 'nor shows the organisers'' moments to the guests'
);

-- ---------- a wedding with organiser moments only ----------

update public.guest_page_moments set visibility = 'organisers' where id = '70000000-0000-0000-0000-0000000000e1';
select ok(
  (public.get_invitation('40000000-0000-0000-0000-0000000000e1') -> 'wedding' ->> 'first_day') is null
  and public.get_guest_page('40000000-0000-0000-0000-0000000000e1') -> 'moments' = '[]'::jsonb,
  'with no moment for guests, they get no date and no programme'
);

-- ---------- a vendor removed ----------

delete from public.budget_suppliers where id = '60000000-0000-0000-0000-0000000000e1';
select is(
  (select count(*)::int from public.guest_page_moments
    where wedding_id = '20000000-0000-0000-0000-0000000000e1' and supplier_id is null),
  3, 'removing a vendor keeps its moments'
);

-- ---------- a guard for later ----------
-- Every function or view that reads the table must say which moments it means.

-- Three give no moment to anyone: assistant_table returns a table's name,
-- assistant_snapshot keeps what a removal took (no role can call it), and
-- undo_assistant_changes, for organisers, says only which changes it undid.
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'union_private') and p.prosrc ~ 'guest_page_moments' and p.prosrc !~ 'visibility'
      and p.proname not in ('assistant_table', 'assistant_snapshot', 'undo_assistant_changes')$$,
  'no function reads the moments without looking at their visibility'
);

select is_empty(
  $$select viewname::text from pg_views
    where schemaname = 'public' and definition ~ 'guest_page_moments' and definition !~ 'visibility'$$,
  'no view does either'
);

select * from finish();
rollback;
