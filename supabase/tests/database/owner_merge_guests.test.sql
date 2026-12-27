begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(33);

--   1 owner of wedding 1
--   2 an active collaborator on wedding 1
--   3 owner of wedding 2, with no standing at wedding 1
insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000001', 'merge-owner@example.test'),
  ('10000000-0000-0000-0000-000000000002', 'merge-collaborator@example.test'),
  ('10000000-0000-0000-0000-000000000003', 'merge-outsider@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Alex', 'Sam'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', 'Kim', 'Lee');

insert into public.wedding_collaborators (wedding_id, email, user_id, status)
values (
  '20000000-0000-0000-0000-000000000001',
  'merge-collaborator@example.test',
  '10000000-0000-0000-0000-000000000002',
  'active'
);

-- Guests are grouped by what each merge is about. Ids run 3000...00NN and a
-- token, where one matters, is 4000...00NN for the same NN.
--   01 02   two ordinary guests at wedding 1, for the refusals
--   03      a guest at wedding 2
--   11 12   fill-in: the source has details the target lacks
--   21 22   both have already replied
--   31 32   relationships: 33 and 34 are children
--   41 42   explicit field choices
--   51 52   an explicit choice to blank the age
--   61 62   merged by the collaborator
--   71 72   both have a partner: 73 is the target's, 74 the source's
--   81 82   only the source has a partner: 83
--   91 92   merged by the guest through their own link, both have a partner:
--           93 is the target's, 94 the source's
--   95 96   recorded as each other's partners
insert into public.guests (id, wedding_id, invite_token, first_name, last_name, email, phone, age_years)
values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Alpha', null, null, null, null),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', 'Beta', null, null, null, null),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003', 'Zed', null, null, null, null),
  ('30000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000011', 'Target', null, 'target@example.test', null, null),
  ('30000000-0000-0000-0000-000000000012', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000012', 'Source', 'Sourcename', 'source@example.test', '0612345678', 34),
  ('30000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000021', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000022', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000022', 'Source', null, null, null, null),
  ('30000000-0000-0000-0000-000000000031', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000031', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000032', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000032', 'Source', null, null, null, null),
  ('30000000-0000-0000-0000-000000000033', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000033', 'Child one', null, null, null, 5),
  ('30000000-0000-0000-0000-000000000034', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000034', 'Child two', null, null, null, 7),
  ('30000000-0000-0000-0000-000000000041', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000041', 'Tee', 'Targetlast', 'target4@example.test', null, null),
  ('30000000-0000-0000-0000-000000000042', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000042', 'Ess', 'Sourcelast', 'source4@example.test', null, 10),
  ('30000000-0000-0000-0000-000000000051', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000051', 'Target', null, null, null, 40),
  ('30000000-0000-0000-0000-000000000052', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000052', 'Source', null, null, null, 10),
  ('30000000-0000-0000-0000-000000000061', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000061', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000062', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000062', 'Source', null, null, null, null),
  ('30000000-0000-0000-0000-000000000071', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000071', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000072', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000072', 'Source', null, null, null, null),
  ('30000000-0000-0000-0000-000000000073', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000073', 'Target partner', null, null, null, null),
  ('30000000-0000-0000-0000-000000000074', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000074', 'Source partner', null, null, null, null),
  ('30000000-0000-0000-0000-000000000081', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000081', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000082', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000082', 'Source', null, null, null, null),
  ('30000000-0000-0000-0000-000000000083', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000083', 'Source partner', null, null, null, null),
  ('30000000-0000-0000-0000-000000000091', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000091', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000092', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000092', 'Source', null, null, null, null),
  ('30000000-0000-0000-0000-000000000093', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000093', 'Target partner', null, null, null, null),
  ('30000000-0000-0000-0000-000000000094', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000094', 'Source partner', null, null, null, null),
  ('30000000-0000-0000-0000-000000000095', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000095', 'Target', null, null, null, null),
  ('30000000-0000-0000-0000-000000000096', '20000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000096', 'Source', null, null, null, null);

insert into public.rsvps (guest_id, status)
values
  ('30000000-0000-0000-0000-000000000012', 'attending'),
  ('30000000-0000-0000-0000-000000000021', 'declined'),
  ('30000000-0000-0000-0000-000000000022', 'attending');

insert into public.guest_relationships (wedding_id, from_guest, to_guest, kind)
values
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000032', '30000000-0000-0000-0000-000000000033', 'parent_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000032', '30000000-0000-0000-0000-000000000034', 'parent_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000031', '30000000-0000-0000-0000-000000000033', 'parent_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000071', '30000000-0000-0000-0000-000000000073', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000073', '30000000-0000-0000-0000-000000000071', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000072', '30000000-0000-0000-0000-000000000074', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000074', '30000000-0000-0000-0000-000000000072', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000082', '30000000-0000-0000-0000-000000000083', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000083', '30000000-0000-0000-0000-000000000082', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000091', '30000000-0000-0000-0000-000000000093', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000093', '30000000-0000-0000-0000-000000000091', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000092', '30000000-0000-0000-0000-000000000094', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000094', '30000000-0000-0000-0000-000000000092', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000095', '30000000-0000-0000-0000-000000000096', 'partner_of'),
  ('20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000096', '30000000-0000-0000-0000-000000000095', 'partner_of');

-- Who may merge ---------------------------------------------------------

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';

select throws_ok(
  $$select public.owner_merge_guests('30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001')$$,
  'P0001',
  'Not signed in',
  'a call with no signed-in user is refused'
);

set local role anon;

select throws_ok(
  $$select public.owner_merge_guests('30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001')$$,
  '42501',
  null,
  'the anon role cannot call it at all'
);

reset role;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000003", "role": "authenticated", "email": "merge-outsider@example.test"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000003';
set local role authenticated;

select throws_ok(
  $$select public.owner_merge_guests('30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001')$$,
  'P0001',
  'Not authorised',
  'someone with no standing at the wedding cannot merge its guests'
);

reset role;

select is(
  (select count(*) from public.guests
    where id in ('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002')),
  2::bigint,
  'the refused merge left both guests in place'
);

-- The owner: refusals first, then the merges themselves ------------------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000001", "role": "authenticated", "email": "merge-owner@example.test"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
set local role authenticated;

select throws_ok(
  $$select public.owner_merge_guests('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003')$$,
  'P0001',
  'Guests belong to different weddings',
  'guests from two different weddings cannot be merged'
);

select throws_ok(
  $$select public.owner_merge_guests('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-0000000000ff')$$,
  'P0001',
  'Unknown source or target guest',
  'merging into a guest that does not exist is refused'
);

select throws_ok(
  $$select public.owner_merge_guests('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001')$$,
  'P0001',
  'Cannot merge a guest into itself',
  'a guest cannot be merged into itself'
);

select results_eq(
  $$select r ->> 'status', r ->> 'guest_id'
      from (select public.owner_merge_guests(
        '30000000-0000-0000-0000-000000000012',
        '30000000-0000-0000-0000-000000000011'
      ) as r) as s$$,
  $$values ('merged', '30000000-0000-0000-0000-000000000011')$$,
  'the owner can merge, and is told which guest survives'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000022',
      '30000000-0000-0000-0000-000000000021'
    )$$,
  'the owner can merge two guests who have both replied'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000032',
      '30000000-0000-0000-0000-000000000031'
    )$$,
  'the owner can merge a guest who has relationships'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000042',
      '30000000-0000-0000-0000-000000000041',
      '{"first_name": "Chosen", "last_name": null, "email": "picked@example.test"}'
    )$$,
  'the owner can merge and choose the surviving details'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000052',
      '30000000-0000-0000-0000-000000000051',
      '{"age_years": null}'
    )$$,
  'the owner can merge and choose to leave the age blank'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000072',
      '30000000-0000-0000-0000-000000000071'
    )$$,
  'the owner can merge two guests who each have a different partner'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000082',
      '30000000-0000-0000-0000-000000000081'
    )$$,
  'the owner can merge when only the source has a partner'
);

select lives_ok(
  $$select public.owner_merge_guests(
      '30000000-0000-0000-0000-000000000096',
      '30000000-0000-0000-0000-000000000095'
    )$$,
  'the owner can merge two guests recorded as each other''s partners'
);

-- _merge_guests skips every access check, so only security definer RPCs
-- that do their own may call it.
select throws_ok(
  $$select public._merge_guests(
      '30000000-0000-0000-0000-000000000002',
      '30000000-0000-0000-0000-000000000001'
    )$$,
  '42501',
  null,
  'a signed-in user cannot call the merge helper directly'
);

reset role;

-- What a merge leaves behind ---------------------------------------------

select is(
  (select count(*) from public.guests where id = '30000000-0000-0000-0000-000000000012'),
  0::bigint,
  'the source guest is gone after a merge'
);

-- The target's own values win; the source only fills gaps.
select results_eq(
  $$select first_name, last_name, email, phone, age_years
      from public.guests
     where id = '30000000-0000-0000-0000-000000000011'$$,
  $$values ('Target', 'Sourcename', 'target@example.test', '0612345678', 34)$$,
  'the target keeps what it had and takes only what it was missing from the source'
);

select results_eq(
  $$select status::text from public.rsvps where guest_id = '30000000-0000-0000-0000-000000000011'$$,
  $$values ('attending')$$,
  'a reply given only by the source moves to the target'
);

-- Read straight from guests: that lookup is all get_invitation does with a
-- token, and unlike the RPC it reports a broken link as a failed assertion
-- instead of raising.
select is(
  (select id from public.guests where invite_token = '40000000-0000-0000-0000-000000000012'),
  '30000000-0000-0000-0000-000000000011'::uuid,
  'the source''s invitation token now belongs to the surviving guest'
);

select results_eq(
  $$select guest_id::text, status::text
      from public.rsvps
     where guest_id in ('30000000-0000-0000-0000-000000000021', '30000000-0000-0000-0000-000000000022')$$,
  $$values ('30000000-0000-0000-0000-000000000021', 'declined')$$,
  'when both had replied the target''s reply is kept and the source''s is dropped'
);

select results_eq(
  $$select to_guest::text
      from public.guest_relationships
     where from_guest = '30000000-0000-0000-0000-000000000031' and kind = 'parent_of'
     order by 1$$,
  $$values ('30000000-0000-0000-0000-000000000033'), ('30000000-0000-0000-0000-000000000034')$$,
  'the source''s relationships move to the target without duplicating one it already had'
);

select results_eq(
  $$select first_name, last_name, email
      from public.guests
     where id = '30000000-0000-0000-0000-000000000041'$$,
  $$values ('Chosen', null, 'picked@example.test')$$,
  'chosen details win, and a blank last name stays blank rather than refilling from the source'
);

-- age_years is coalesced by _merge_guests too, so owner_merge_guests has to
-- clear the source's copy for a blanked age to stick.
select is(
  (select age_years from public.guests where id = '30000000-0000-0000-0000-000000000051'),
  null,
  'an age the owner chose to leave blank stays blank'
);

-- A guest has one partner, stored as a mirrored pair of partner_of rows.
select results_eq(
  $$select right(from_guest::text, 2), right(to_guest::text, 2)
      from public.guest_relationships
     where kind = 'partner_of'
       and '30000000-0000-0000-0000-000000000071' in (from_guest, to_guest)
     order by 1$$,
  $$values ('71', '73'), ('73', '71')$$,
  'when both had a partner the target keeps its own'
);

select is(
  (select count(*) from public.guest_relationships
    where kind = 'partner_of'
      and '30000000-0000-0000-0000-000000000074' in (from_guest, to_guest)),
  0::bigint,
  'the source''s partner is left without a partner rather than given a second one'
);

select results_eq(
  $$select right(from_guest::text, 2), right(to_guest::text, 2)
      from public.guest_relationships
     where kind = 'partner_of'
       and '30000000-0000-0000-0000-000000000081' in (from_guest, to_guest)
     order by 1$$,
  $$values ('81', '83'), ('83', '81')$$,
  'when only the source had a partner, the partnership moves to the target'
);

-- Merged into one guest, the pair has no one left to point at: the
-- survivor must not end up as its own partner.
select is(
  (select count(*) from public.guest_relationships
    where kind = 'partner_of'
      and ('30000000-0000-0000-0000-000000000095' in (from_guest, to_guest)
        or '30000000-0000-0000-0000-000000000096' in (from_guest, to_guest))),
  0::bigint,
  'merging two guests recorded as each other''s partners leaves no partner rows behind'
);

-- A collaborator -----------------------------------------------------------

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000002", "role": "authenticated", "email": "merge-collaborator@example.test"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
set local role authenticated;

select results_eq(
  $$select r ->> 'status', r ->> 'guest_id'
      from (select public.owner_merge_guests(
        '30000000-0000-0000-0000-000000000062',
        '30000000-0000-0000-0000-000000000061'
      ) as r) as s$$,
  $$values ('merged', '30000000-0000-0000-0000-000000000061')$$,
  'an active collaborator can merge guests at the wedding'
);

reset role;

-- A guest merging through their own link -------------------------------------
-- rsvp_merge_into is the guest-side merge: it takes the source's invitation
-- token, is open to signed-out guests, and uses the same _merge_guests helper.

set local request.jwt.claims = '';
set local request.jwt.claim.sub = '';
set local role anon;

select lives_ok(
  $$select public.rsvp_merge_into(
      '40000000-0000-0000-0000-000000000092',
      '30000000-0000-0000-0000-000000000091'
    )$$,
  'a guest can merge into a guest who already has a different partner'
);

select throws_ok(
  $$select public._merge_guests(
      '30000000-0000-0000-0000-000000000002',
      '30000000-0000-0000-0000-000000000001'
    )$$,
  '42501',
  null,
  'a signed-out visitor cannot call the merge helper directly'
);

reset role;

select results_eq(
  $$select right(from_guest::text, 2), right(to_guest::text, 2)
      from public.guest_relationships
     where kind = 'partner_of'
       and '30000000-0000-0000-0000-000000000091' in (from_guest, to_guest)
     order by 1$$,
  $$values ('91', '93'), ('93', '91')$$,
  'after a guest-side merge the target keeps its own partner'
);

select is(
  (select count(*) from public.guest_relationships
    where kind = 'partner_of'
      and '30000000-0000-0000-0000-000000000094' in (from_guest, to_guest)),
  0::bigint,
  'after a guest-side merge the source''s partner is left without a partner'
);

select * from finish();
rollback;
