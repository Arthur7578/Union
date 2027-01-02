begin;

-- The sentences of a look the couple rewrote: read by guests on both links,
-- for the look they open only; written by the wedding's organisers only.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000b1', 'words-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000b2', 'words-stranger@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Words', 'Owner', 'wordsf0');
insert into public.guests (id, wedding_id, invite_token, first_name)
values ('30000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000b1', '40000000-0000-0000-0000-0000000000b1', 'Claire');
insert into public.guest_pages (wedding_id, template) values ('20000000-0000-0000-0000-0000000000b1', 'provence');

select is(
  public.get_guest_page('40000000-0000-0000-0000-0000000000b1') -> 'page' -> 'look_words', '{}'::jsonb,
  'nothing rewritten: nothing sent'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
update public.guest_pages
set look_words = '{"provence": {"yes_title": {"fr": "Youpi !"}}, "carton": {"other": {"fr": "Ailleurs"}}}'::jsonb
where wedding_id = '20000000-0000-0000-0000-0000000000b1';
select is(
  (select look_words -> 'provence' from public.guest_pages where wedding_id = '20000000-0000-0000-0000-0000000000b1'),
  '{"yes_title": {"fr": "Youpi !"}}'::jsonb,
  'an organiser rewrites a sentence'
);
select throws_ok(
  $$ update public.guest_pages set look_words = '[]'::jsonb where wedding_id = '20000000-0000-0000-0000-0000000000b1' $$,
  '23514', null, 'only an object is kept'
);

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
update public.guest_pages set look_words = '{}'::jsonb where wedding_id = '20000000-0000-0000-0000-0000000000b1';
reset role;
select is(
  (select look_words -> 'provence' from public.guest_pages where wedding_id = '20000000-0000-0000-0000-0000000000b1'),
  '{"yes_title": {"fr": "Youpi !"}}'::jsonb,
  'an organiser of another wedding cannot'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  public.get_guest_page('40000000-0000-0000-0000-0000000000b1') -> 'page' -> 'look_words',
  '{"yes_title": {"fr": "Youpi !"}}'::jsonb,
  'guest link: the sentences of the look guests open, and no other look''s'
);
select is(
  public.get_wedding_page_by_join_code('wordsf0') -> 'guest_page' -> 'page' -> 'look_words',
  '{"yes_title": {"fr": "Youpi !"}}'::jsonb,
  'group link: the same'
);
select throws_ok('select look_words from public.guest_pages', '42501', null, 'a signed-out visitor does not read the table');
reset role;

update public.guest_pages set template = 'classic' where wedding_id = '20000000-0000-0000-0000-0000000000b1';
select is(
  public.get_guest_page('40000000-0000-0000-0000-0000000000b1') -> 'page' -> 'look_words', '{}'::jsonb,
  'another look: kept, not sent'
);

select * from finish();
rollback;
