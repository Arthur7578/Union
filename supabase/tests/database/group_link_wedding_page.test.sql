begin;

-- The wedding page behind the group link (20270102110000): what the couple
-- wrote for their guests, for anyone holding the code, and nothing about
-- anyone; the same page as a guest who has not replied reads.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(17);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-0000000000f0', 'page-a@example.test'),
  ('10000000-0000-0000-0000-0000000000f1', 'page-b@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code, address_visibility, address_line)
values
  ('20000000-0000-0000-0000-0000000000f0', '10000000-0000-0000-0000-0000000000f0', 'Margot', 'Arthur', 'pagef0', 'hidden', '1 Canary Lane'),
  ('20000000-0000-0000-0000-0000000000f1', '10000000-0000-0000-0000-0000000000f1', 'Kim', 'Lee', 'pagef1', 'hidden', null);

insert into public.guest_pages (wedding_id, template, welcome, shuttle)
values ('20000000-0000-0000-0000-0000000000f0', 'medallion', '{"en": "Our word"}', '{"en": "Shuttle at noon"}');

insert into public.guest_page_moments (wedding_id, day, title, visibility, team_note)
values
  ('20000000-0000-0000-0000-0000000000f0', '2027-06-12', '{"en": "Ceremony"}', 'guests', 'Canary cue'),
  ('20000000-0000-0000-0000-0000000000f0', '2027-06-10', '{"en": "Canary setup"}', 'organisers', null);

insert into public.guests (id, wedding_id, invite_token, first_name, last_name, email)
values ('30000000-0000-0000-0000-0000000000f0', '20000000-0000-0000-0000-0000000000f0',
        '40000000-0000-0000-0000-0000000000f0', 'Canaryguest', 'Canaryfamily', 'canary@example.test');

insert into public.rsvps (guest_id, status, message)
values ('30000000-0000-0000-0000-0000000000f0', 'pending', 'Canary message')
on conflict (guest_id) do update set message = excluded.message;

insert into public.forms (wedding_id, title, kind, purpose, published, questions, rsvp_copy)
values ('20000000-0000-0000-0000-0000000000f0', 'Reply', 'rsvp', 'primary', true,
        '[{"id": "q1", "kind": "short", "label": {"en": "Canary question"}}]', '{"title": {"en": "Join us"}}');

set local role anon;

select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'wedding' ->> 'partner_one', 'Margot',
  'a signed-out visitor with the code reads the wedding'
);
select is(
  public.get_wedding_page_by_join_code(' PAGEF0 ') -> 'guest_page' -> 'page' -> 'welcome' ->> 'en', 'Our word',
  'and what the couple wrote, however the code is typed'
);
select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'guest_page',
  public.get_guest_page('40000000-0000-0000-0000-0000000000f0'),
  'the same page as a guest who has not replied'
);
select is(
  jsonb_array_length(public.get_wedding_page_by_join_code('pagef0') -> 'guest_page' -> 'moments'), 1,
  'the organisers'' moment stays out'
);
select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'guest_page' -> 'page' ->> 'shuttle', null,
  'the shuttle waits for a yes'
);
select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'wedding' ->> 'address', null,
  'a hidden address stays hidden'
);
select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'rsvp_form' -> 'title' ->> 'en', 'Join us',
  'the reply is announced in the couple''s words'
);
select ok(
  not (public.get_wedding_page_by_join_code('pagef0') -> 'rsvp_form' ? 'questions'),
  'without its questions'
);
select ok(
  public.get_wedding_page_by_join_code('pagef0')::text !~* 'canary',
  'no guest, reply, question, organisers'' note or hidden address comes with it'
);
select is(
  public.get_wedding_page_by_join_code('pagef1') -> 'guest_page' -> 'moments', '[]'::jsonb,
  'another wedding''s code opens that wedding only'
);
select is(public.get_wedding_page_by_join_code('unknown'), null, 'an unknown code gets nothing');
select is(public.get_wedding_page_by_join_code(null), null, 'nor does a null one');
select throws_ok(
  $$select public._guest_page_content('20000000-0000-0000-0000-0000000000f0', true)$$, '42501', null,
  'the shared part, which checks no access, is closed to signed-out visitors'
);

reset role;
set local role authenticated;
select throws_ok(
  $$select public._guest_page_content('20000000-0000-0000-0000-0000000000f0', true)$$, '42501', null,
  'and to any signed-in account'
);

reset role;
update public.rsvps set status = 'attending' where guest_id = '30000000-0000-0000-0000-0000000000f0';
set local role anon;
select is(
  public.get_guest_page('40000000-0000-0000-0000-0000000000f0') -> 'page' -> 'shuttle' ->> 'en', 'Shuttle at noon',
  'after a yes, the guest''s own link still gives the shuttle'
);
select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'guest_page' -> 'page' ->> 'shuttle', null,
  'and the group link still does not'
);

reset role;
update public.guest_pages set template = 'carton' where wedding_id = '20000000-0000-0000-0000-0000000000f0';
set local role anon;
select is(
  public.get_wedding_page_by_join_code('pagef0') -> 'guest_page' -> 'page' -> 'shuttle' ->> 'en', 'Shuttle at noon',
  'on the carton the shuttle shows before a yes, there as here'
);

select * from finish();
rollback;
