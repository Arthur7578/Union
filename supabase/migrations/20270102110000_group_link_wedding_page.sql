-- ============================================================
-- The group link shows the wedding page
--
-- What changes:
--   * _guest_page_content(wedding, attending)  new and internal: the body of
--     get_guest_page, word for word, so the two links below can never show
--     two different pages.
--   * get_guest_page                 reads through it; same answer as before.
--   * get_wedding_page_by_join_code  new, for signed-out visitors: the page a
--     guest who has not replied yet would read, from the group link's code.
--
-- Why: a guest opening the group link was asked their first name, then sent
-- into the reply, without ever meeting the page that presents the wedding.
-- They now read it first, and say who they are only to reply.
--
-- What it discloses, to anyone holding the group link: what the couple wrote
-- for their guests, and nothing about anyone. No guest, no reply, no form's
-- questions, no organisers' moment; the address as far as
-- address_visibility says; the shuttle only where the look shows it before a
-- yes (the carton).
--
-- Additive: main's code does not call the new functions.
-- ============================================================

create function public._guest_page_content(p_wedding_id uuid, p_attending boolean)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'page', (
      select jsonb_build_object(
        'welcome', p.welcome,
        'travel_train', p.travel_train,
        'travel_plane', p.travel_plane,
        'travel_car', p.travel_car,
        'shuttle', case when p_attending or p.template = 'carton' then p.shuttle end,
        'stays_intro', p.stays_intro,
        'stays_average', (
          select case when count(*) >= 2 then round(avg(r.guest_price)) end
            from public.room_blocks r
           where r.wedding_id = p.wedding_id
             and r.guest_price_visibility = 'average'
             and r.guest_price > 0
        ),
        'dress_code', p.dress_code,
        'dress_text', p.dress_text,
        'dress_note', p.dress_note,
        'palette', p.palette,
        'template', p.template,
        'venue_intro', p.venue_intro,
        'venue_facts', p.venue_facts,
        'dress_looks', p.dress_looks,
        'dress_more', p.dress_more,
        'cover_photo', p.cover_photo,
        'venue_photo', p.venue_photo
      )
      from public.guest_pages p
      where p.wedding_id = p_wedding_id
    ),
    'moments', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', m.id,
          'day', m.day,
          'starts_at', to_char(m.starts_at, 'HH24:MI'),
          'day_part', m.day_part,
          'title', m.title,
          'place', m.place,
          'note', m.note,
          'icon', m.icon
        )
        order by m.day, coalesce(m.starts_at, case m.day_part when 'morning' then time '06:00' when 'morning_afternoon' then time '06:00' when 'afternoon' then time '12:00' when 'afternoon_evening' then time '12:00' when 'evening' then time '18:00' end) nulls first, m.created_at
      )
      from public.guest_page_moments m
      where m.wedding_id = p_wedding_id
        and m.visibility = 'guests'
    ), '[]'::jsonb),
    'faq', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', f.id, 'question', f.question, 'answer', f.answer)
        order by f.sort_order, f.created_at
      )
      from public.guest_page_faq f
      where f.wedding_id = p_wedding_id
    ), '[]'::jsonb),
    'stays', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', b.id, 'name', b.name, 'price_note', b.price_note)
          || jsonb_strip_nulls(jsonb_build_object(
            'guest_name', b.guest_name,
            'guest_text', b.guest_text,
            'price', case when b.guest_price_visibility = 'shown' then b.guest_price end,
            'averaged', case when b.guest_price_visibility = 'average' and b.guest_price > 0 then true end
          ))
        order by b.sort_order, b.created_at
      )
      from public.room_blocks b
      where b.wedding_id = p_wedding_id
    ), '[]'::jsonb)
  );
$$;

comment on function public._guest_page_content(uuid, boolean) is
  'What the couple wrote for their guests, as get_guest_page and get_wedding_page_by_join_code return it. Internal: it checks no access.';

revoke all on function public._guest_page_content(uuid, boolean) from public, anon, authenticated;

create or replace function public.get_guest_page(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_guest     public.guests%rowtype;
  v_attending boolean;
begin
  select * into v_guest from public.guests where invite_token = p_token;
  if v_guest.id is null then
    raise exception 'Invalid invitation token';
  end if;

  -- "Said yes" is the household's: the guest, or someone they answer
  -- for (their partner or child, or a relative they added).
  select exists (
    select 1
    from public.rsvps r
    where r.status = 'attending'
      and (
        r.guest_id = v_guest.id
        or exists (
          select 1 from public.guest_relationships gr
          where gr.from_guest = v_guest.id and gr.to_guest = r.guest_id
        )
        or exists (
          select 1 from public.guests c
          where c.id = r.guest_id and c.added_by_guest_id = v_guest.id
        )
      )
  ) into v_attending;

  return public._guest_page_content(v_guest.wedding_id, v_attending);
end;
$$;

create function public.get_wedding_page_by_join_code(p_join_code text)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  select jsonb_build_object(
    'wedding', jsonb_build_object(
      'partner_one', w.partner_one,
      'partner_two', w.partner_two,
      'first_day', public.first_day(w),
      'last_day', public.last_day(w),
      'venue_name', public._wedding_venue_name(w),
      'address_visibility', w.address_visibility,
      'address', public._wedding_address(w),
      'faire_part_copy', w.faire_part_copy,
      'default_locale', w.default_locale,
      'guest_modules', coalesce(w.guest_modules, '{}'::jsonb),
      'allow_rsvp_maybe', w.allow_rsvp_maybe
    ),
    'guest_page', public._guest_page_content(w.id, false),
    -- The reply as the page announces it: its wording and its dates. Its
    -- questions wait for the guest to say who they are.
    'rsvp_form', (
      select jsonb_build_object(
        'title', nullif(f.rsvp_copy -> 'title', 'null'::jsonb),
        'subtitle', nullif(f.rsvp_copy -> 'subtitle', 'null'::jsonb),
        'label_attending', nullif(f.rsvp_copy -> 'label_attending', 'null'::jsonb),
        'label_maybe', nullif(f.rsvp_copy -> 'label_maybe', 'null'::jsonb),
        'label_declined', nullif(f.rsvp_copy -> 'label_declined', 'null'::jsonb),
        'published', f.published,
        'opens_at', f.opens_at,
        'closes_at', f.closes_at
      )
      from public.forms f
      where f.wedding_id = w.id
        and f.kind = 'rsvp' and f.purpose = 'primary'
      limit 1
    )
  )
  from public.weddings w
  where w.join_code = lower(trim(coalesce(p_join_code, '')));
$$;

comment on function public.get_wedding_page_by_join_code(text) is
  'The wedding page behind a group link, as a guest who has not replied reads it; null for an unknown code. Returns nothing about any guest.';

revoke all on function public.get_wedding_page_by_join_code(text) from public;
grant execute on function public.get_wedding_page_by_join_code(text) to anon, authenticated;
