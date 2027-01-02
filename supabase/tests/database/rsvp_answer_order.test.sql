begin;

-- The couple's order of the RSVP's answers reaches the guest's own link and
-- the group link; someone else's organiser cannot change it.

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(8);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-0000000000a1', 'order-owner@example.test'),
  ('10000000-0000-0000-0000-0000000000a2', 'order-stranger@example.test');

insert into public.weddings (id, owner_id, partner_one, partner_two, join_code)
values ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000a1', 'Order', 'Owner', 'orderf0');

-- The hosted project grants its tables to `authenticated`; the local CLI does
-- not. Row level security, tested here, still decides which rows.
grant select, update on public.forms to authenticated;
grant select on public.weddings to authenticated;

insert into public.guests (id, wedding_id, invite_token, first_name)
values ('30000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', '40000000-0000-0000-0000-0000000000a1', 'Claire');

insert into public.forms (id, wedding_id, kind, purpose, title, published, rsvp_copy)
values ('50000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 'rsvp', 'primary', 'RSVP', true,
  '{"label_attending": {"en": "We will be there"}}'::jsonb);

select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000a1') -> 'rsvp_form' -> 'answer_order', 'null'::jsonb,
  'guest link: no order chosen, none sent'
);
select is(
  public.get_wedding_page_by_join_code('orderf0') -> 'rsvp_form' -> 'answer_order', 'null'::jsonb,
  'group link: no order chosen, none sent'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
update public.forms set rsvp_copy = '{"answer_order": ["declined"]}'::jsonb where id = '50000000-0000-0000-0000-0000000000a1';
reset role;
select is(
  (select rsvp_copy from public.forms where id = '50000000-0000-0000-0000-0000000000a1'),
  '{"label_attending": {"en": "We will be there"}}'::jsonb,
  'an organiser of another wedding cannot change the order'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
update public.forms
set rsvp_copy = rsvp_copy || '{"answer_order": ["declined", "maybe", "attending"]}'::jsonb
where id = '50000000-0000-0000-0000-0000000000a1';
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000a1') -> 'rsvp_form' -> 'answer_order',
  '["declined", "maybe", "attending"]'::jsonb,
  'guest link: the couple''s order is sent'
);
select is(
  public.get_wedding_page_by_join_code('orderf0') -> 'rsvp_form' -> 'answer_order',
  '["declined", "maybe", "attending"]'::jsonb,
  'group link: the couple''s order is sent'
);
select is(
  public.get_invitation('40000000-0000-0000-0000-0000000000a1') -> 'rsvp_form' -> 'label_attending',
  '{"en": "We will be there"}'::jsonb,
  'guest link: the wording is still sent'
);
select is(
  public.get_wedding_page_by_join_code('orderf0') -> 'rsvp_form' -> 'label_attending',
  '{"en": "We will be there"}'::jsonb,
  'group link: the wording is still sent'
);
select is(public.get_wedding_page_by_join_code('nobody'), null, 'an unknown code still returns nothing');
reset role;

select * from finish();
rollback;
