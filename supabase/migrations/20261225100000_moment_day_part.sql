-- ============================================================
-- A programme moment may be set in a part of the day
--
-- What changes:
--   * guest_page_moments.day_part  'morning', 'afternoon' or 'evening',
--                                  in place of an exact hour. A moment
--                                  has an hour, a part of the day, or
--                                  neither; never both.
--   * get_guest_page               returns day_part, and orders a part of
--                                  the day at its start (06:00, 12:00,
--                                  18:00) among the exact hours, as
--                                  compareMomentTimes does in the app.
--
-- Why: the couple often knows "in the afternoon" long before "16:30".
--
-- Access is unchanged: the column falls under the table's existing
-- policies, and get_guest_page keeps its token check and its grants.
-- ============================================================

alter table public.guest_page_moments
  add column if not exists day_part text;

alter table public.guest_page_moments drop constraint if exists guest_page_moments_day_part_known;
alter table public.guest_page_moments
  add constraint guest_page_moments_day_part_known check (
    day_part is null or day_part in ('morning', 'afternoon', 'evening')
  );

alter table public.guest_page_moments drop constraint if exists guest_page_moments_hour_or_part;
alter table public.guest_page_moments
  add constraint guest_page_moments_hour_or_part check (starts_at is null or day_part is null);

comment on column public.guest_page_moments.day_part is
  'Morning, afternoon or evening, for a moment with no exact hour. Never set together with starts_at.';

-- As before (20261210120000), plus each moment's day_part and its order.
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

  return jsonb_build_object(
    'page', (
      select jsonb_build_object(
        'welcome', p.welcome,
        'travel_train', p.travel_train,
        'travel_plane', p.travel_plane,
        'travel_car', p.travel_car,
        'shuttle', case when v_attending then p.shuttle end,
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
      where p.wedding_id = v_guest.wedding_id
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
        order by
          m.day,
          coalesce(m.starts_at, case m.day_part
            when 'morning' then time '06:00'
            when 'afternoon' then time '12:00'
            when 'evening' then time '18:00'
          end) nulls first,
          m.created_at
      )
      from public.guest_page_moments m
      where m.wedding_id = v_guest.wedding_id
    ), '[]'::jsonb),
    'faq', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', f.id, 'question', f.question, 'answer', f.answer)
        order by f.sort_order, f.created_at
      )
      from public.guest_page_faq f
      where f.wedding_id = v_guest.wedding_id
    ), '[]'::jsonb),
    'stays', coalesce((
      select jsonb_agg(
        jsonb_build_object('id', b.id, 'name', b.name, 'price_note', b.price_note)
        order by b.sort_order, b.created_at
      )
      from public.room_blocks b
      where b.wedding_id = v_guest.wedding_id
    ), '[]'::jsonb)
  );
end;
$$;

comment on function public.get_guest_page(uuid) is
  'The couple''s guest page content one invitation link may read: page texts (shuttle only after a household yes), template, venue facts, outfit ideas, photo paths (private bucket, signed by the server), moments with their icon, FAQ, and stays (name and price line only).';

revoke all on function public.get_guest_page(uuid) from public;
grant execute on function public.get_guest_page(uuid) to anon, authenticated;
