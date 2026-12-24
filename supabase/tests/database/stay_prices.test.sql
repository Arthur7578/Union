begin;

-- What a place to stay costs (20261225140000): hidden unless the couple says
-- otherwise, and the average never gives a hidden price away.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

insert into auth.users (id, email)
values
  ('10000000-0000-0000-0000-000000000097', 'price-owner@example.test'),
  ('10000000-0000-0000-0000-000000000098', 'price-outsider@example.test');
insert into public.weddings (id, owner_id, partner_one, partner_two)
values
  ('20000000-0000-0000-0000-000000000097', '10000000-0000-0000-0000-000000000097', 'Margot', 'Arthur'),
  ('20000000-0000-0000-0000-000000000098', '10000000-0000-0000-0000-000000000098', 'Other', 'Couple');
insert into public.guests (id, wedding_id, invite_token, first_name)
values ('30000000-0000-0000-0000-000000000097', '20000000-0000-0000-0000-000000000097', '40000000-0000-0000-0000-000000000097', 'Claire');
insert into public.guest_pages (wedding_id) values ('20000000-0000-0000-0000-000000000097');
insert into public.room_blocks (id, wedding_id, name, sort_order)
values
  ('60000000-0000-0000-0000-000000000971', '20000000-0000-0000-0000-000000000097', 'Estate', 1),
  ('60000000-0000-0000-0000-000000000972', '20000000-0000-0000-0000-000000000097', 'Hotel one', 2),
  ('60000000-0000-0000-0000-000000000973', '20000000-0000-0000-0000-000000000097', 'Hotel two', 3),
  ('60000000-0000-0000-0000-000000000974', '20000000-0000-0000-0000-000000000097', 'Family house', 4);

-- The hosted project gives these by default; a database built from the
-- migrations alone does not. Row level security still decides which rows.
grant select on public.weddings to authenticated;
grant select, update on public.room_blocks to authenticated;

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000097", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000097';
set local role authenticated;

select lives_ok(
  $$update public.room_blocks set guest_price = case name
      when 'Estate' then 77 when 'Hotel one' then 160 when 'Hotel two' then 90 else 0 end$$,
  'the owner writes the prices'
);
select throws_ok(
  $$update public.room_blocks set guest_price = -1 where name = 'Estate'$$,
  '23514', null, 'a price below zero is refused'
);
select throws_ok(
  $$update public.room_blocks set guest_price_visibility = 'maybe' where name = 'Estate'$$,
  '23514', null, 'an unknown visibility is refused'
);

set local request.jwt.claims = '{"sub": "10000000-0000-0000-0000-000000000098", "role": "authenticated"}';
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000098';
update public.room_blocks set guest_price_visibility = 'shown';
reset role;
select is(
  (select count(*) from public.room_blocks
    where wedding_id = '20000000-0000-0000-0000-000000000097' and guest_price_visibility <> 'hidden'),
  0::bigint,
  'another couple cannot reveal the prices'
);

-- ---------- hidden by default ----------
set local role anon;
select ok(
  public.get_guest_page('40000000-0000-0000-0000-000000000097')::text !~ '"price":|"averaged"|160|90\.|77\.',
  'a price nobody chose to show does not reach guests'
);
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000097') #> '{page,stays_average}',
  'null'::jsonb,
  'nor does an average'
);
reset role;

-- ---------- one place marked for the average ----------
update public.room_blocks set guest_price_visibility = 'average' where name in ('Hotel one', 'Family house');
set local role anon;
select is(
  public.get_guest_page('40000000-0000-0000-0000-000000000097') #> '{page,stays_average}',
  'null'::jsonb,
  'one paid place gives no average: it would be its price'
);
reset role;

-- ---------- two, and the free one shown ----------
update public.room_blocks set guest_price_visibility = 'average' where name = 'Hotel two';
update public.room_blocks set guest_price_visibility = 'shown' where name = 'Family house';
set local role anon;
select is(
  (public.get_guest_page('40000000-0000-0000-0000-000000000097') #>> '{page,stays_average}')::numeric,
  125::numeric,
  'the average counts the two hotels, not the hidden estate nor the free house'
);
select is(
  (select array_agg(s ->> 'name' order by s ->> 'name')
     from jsonb_array_elements(public.get_guest_page('40000000-0000-0000-0000-000000000097') -> 'stays') s
    where (s ->> 'averaged')::boolean),
  array['Hotel one', 'Hotel two'],
  'guests are told which places it covers'
);
select is(
  (select (s ->> 'price')::numeric
     from jsonb_array_elements(public.get_guest_page('40000000-0000-0000-0000-000000000097') -> 'stays') s
    where s ->> 'name' = 'Family house'),
  0::numeric,
  'a shown price reaches guests, free included'
);
select ok(
  public.get_guest_page('40000000-0000-0000-0000-000000000097')::text !~ '160|90\.|77\.',
  'the hotels'' own prices and the hidden one stay on the server'
);
select throws_ok(
  $$select guest_price from public.room_blocks$$,
  '42501', null, 'a guest cannot read the table'
);
reset role;

select * from finish();
rollback;
