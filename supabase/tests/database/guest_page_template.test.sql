begin;

-- Guest page templates (20261210120000): the template choice and the
-- medallion design's content, the photo paths kept inside their own
-- wedding's folder, the private guest-page-photos bucket, and what
-- get_guest_page hands a guest link.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(22);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000080', 'template-owner@example.test'),
  ('10000000-0000-0000-0000-000000000081', 'template-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-000000000080', '10000000-0000-0000-0000-000000000080', 'Margot', 'Arthur'),
  ('20000000-0000-0000-0000-000000000081', '10000000-0000-0000-0000-000000000081', 'Other', 'Couple');

insert into public.guests (id, wedding_id, invite_token, first_name)
values
  ('30000000-0000-0000-0000-000000000080', '20000000-0000-0000-0000-000000000080', '40000000-0000-0000-0000-000000000080', 'Claire'),
  ('30000000-0000-0000-0000-000000000081', '20000000-0000-0000-0000-000000000081', '40000000-0000-0000-0000-000000000081', 'Guest of B');

-- ---------- the owner writes ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000080", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000080';
set local role authenticated;

select lives_ok(
  $$insert into public.guest_pages (wedding_id, welcome) values ('20000000-0000-0000-0000-000000000080', '{"fr": "Le mot"}')$$,
  'the owner starts a page'
);

select is(
  (select template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000080'),
  'classic',
  'a page opens on the classic design unless the couple picks another'
);

select lives_ok(
  $$update public.guest_pages
       set template = 'medallion',
           venue_intro = '{"fr": "Trois jours au milieu des oliviers"}',
           venue_facts = '[{"title": {"fr": "Sur place"}, "text": {"fr": "Une orangeraie"}}, {"title": {"fr": "Tout près d''Aix"}}]',
           dress_looks = '[{"title": {"fr": "Pour elles"}, "text": {"fr": "Une robe fluide"}}]',
           dress_more = '{"fr": "Une petite laine le soir"}',
           cover_photo = '20000000-0000-0000-0000-000000000080/50000000-0000-0000-0000-000000000001.jpg',
           venue_photo = '20000000-0000-0000-0000-000000000080/50000000-0000-0000-0000-000000000002.webp'
     where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  'the owner picks the medallion design and writes its content'
);

select lives_ok(
  $$insert into public.guest_page_moments (wedding_id, day, starts_at, title, icon)
    values
      ('20000000-0000-0000-0000-000000000080', '2027-06-12', '17:00', '{"fr": "Cérémonie"}', 'rings'),
      ('20000000-0000-0000-0000-000000000080', '2027-06-12', '20:00', '{"fr": "Dîner"}', null)$$,
  'a moment takes an icon, or none'
);

-- ---------- what the database refuses ----------

select throws_ok(
  $$update public.guest_pages set template = 'brutalist' where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  '23514', null,
  'an unknown template is refused'
);

select throws_ok(
  $$insert into public.guest_page_moments (wedding_id, day, title, icon)
    values ('20000000-0000-0000-0000-000000000080', '2027-06-12', '{"fr": "Feu"}', 'fireworks')$$,
  '23514', null,
  'an unknown icon is refused'
);

select throws_ok(
  $$update public.guest_pages
       set venue_facts = '[{"title": {"fr": "a"}}, {"title": {"fr": "b"}}, {"title": {"fr": "c"}}, {"title": {"fr": "d"}}]'
     where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  '23514', null,
  'more than three venue facts are refused'
);

select throws_ok(
  $$update public.guest_pages set dress_looks = '[{"text": {"fr": "Sans titre"}}]'
     where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  '23514', null,
  'an outfit idea without a title is refused'
);

select throws_ok(
  $$update public.guest_pages
       set cover_photo = '20000000-0000-0000-0000-000000000081/50000000-0000-0000-0000-000000000003.jpg'
     where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  '23514', null,
  'a photo path in another wedding''s folder is refused'
);

select throws_ok(
  $$update public.guest_pages set venue_photo = '../secret.jpg'
     where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  '23514', null,
  'a photo path that is not "<wedding>/<uuid>.<ext>" is refused'
);

-- ---------- someone else's wedding ----------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000081", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000081';

select is_empty(
  $$select 1 from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000080'$$,
  'an outsider does not see the couple''s page or its photo paths'
);

update public.guest_pages set template = 'classic' where wedding_id = '20000000-0000-0000-0000-000000000080';

reset role;

select is(
  (select template from public.guest_pages where wedding_id = '20000000-0000-0000-0000-000000000080'),
  'medallion',
  'an outsider cannot switch the couple''s template'
);

-- ---------- the photo bucket ----------
-- Skipped when the stack runs without the storage schema.

select case
  when to_regclass('storage.buckets') is null then skip('storage schema absent', 1)
  else is(
    (select public from storage.buckets where id = 'guest-page-photos'),
    false,
    'the guest-page-photos bucket is private'
  )
end;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000080", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000080';
set local role authenticated;

select case
  when to_regclass('storage.objects') is null then skip('storage schema absent', 2)
  else collect_tap(
    lives_ok(
      $$insert into storage.objects (bucket_id, name)
        values ('guest-page-photos', '20000000-0000-0000-0000-000000000080/50000000-0000-0000-0000-000000000001.jpg')$$,
      'the owner uploads into their wedding''s folder'
    ),
    throws_ok(
      $$insert into storage.objects (bucket_id, name)
        values ('guest-page-photos', '20000000-0000-0000-0000-000000000081/50000000-0000-0000-0000-000000000009.jpg')$$,
      '42501', null,
      'the owner cannot upload into another wedding''s folder'
    )
  )
end;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000081", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000081';

select case
  when to_regclass('storage.objects') is null then skip('storage schema absent', 1)
  else is_empty(
    $$select 1 from storage.objects
       where bucket_id = 'guest-page-photos'
         and name like '20000000-0000-0000-0000-000000000080/%'$$,
    'an outsider cannot read the couple''s photos'
  )
end;

reset role;
set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;

select case
  when to_regclass('storage.objects') is null then skip('storage schema absent', 1)
  else is_empty(
    $$select 1 from storage.objects where bucket_id = 'guest-page-photos'$$,
    'a signed-out visitor cannot list the photos'
  )
end;

-- ---------- what get_guest_page returns ----------

select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000080') #>> '{page,template}',
  'medallion',
  'a guest link reads which design to open'
);

select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000080') #>> '{page,cover_photo}',
  '20000000-0000-0000-0000-000000000080/50000000-0000-0000-0000-000000000001.jpg',
  'a guest link reads the cover photo path, for the server to sign'
);

select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000080') #> '{page,venue_facts,0,title}',
  '{"fr": "Sur place"}'::jsonb,
  'a guest link reads the venue facts'
);

select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000080') #>> '{page,dress_more,fr}',
  'Une petite laine le soir',
  'a guest link reads the outfit notes'
);

select is(
  (select array_agg(coalesce(m ->> 'icon', '-') order by ord) from jsonb_array_elements(
    public.get_guest_page('40000000-0000-0000-0000-000000000080') -> 'moments'
  ) with ordinality as t(m, ord)),
  array['rings', '-'],
  'each moment comes with its icon, or none'
);

select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000081'),
  '{"page": null, "moments": [], "faq": [], "stays": []}'::jsonb,
  'another wedding''s guest reads nothing of this page'
);

reset role;

select * from finish();
rollback;
