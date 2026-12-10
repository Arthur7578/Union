-- ============================================================
-- Guest page templates: a second design for the wedding page,
-- and the content it needs
--
-- What changes:
--   * guest_pages.template      which design guests open: 'classic'
--                               (the faire-part in its envelope, then
--                               the page, as today) or 'medallion' (a
--                               full-screen cover with the couple's
--                               photo in an oval, the date that turns
--                               into the invitation card, the weekend
--                               driven along a road). The first of a
--                               library of templates the couple tries
--                               and picks from.
--   * guest_pages.venue_intro   one line under the venue's name.
--   * guest_pages.venue_facts   up to three short facts about the
--                               venue ({title, text}).
--   * guest_pages.dress_looks   up to three outfit ideas ({title,
--                               text}), e.g. "Pour elles" / "Pour eux".
--   * guest_pages.dress_more    a longer "a few more ideas" note.
--   * guest_pages.cover_photo   the couple's photo for the cover, and
--   * guest_pages.venue_photo   a picture of the venue: paths in the
--                               private guest-page-photos bucket.
--   * guest_page_moments.icon   the line drawing shown beside a moment.
--   * storage bucket guest-page-photos, private: the couple and their
--     co-organisers upload into their wedding's folder; nobody else
--     reads or writes it.
--   * get_guest_page returns all of the above.
--
-- Why: the medallion design (Margot's iteration of the guest page)
-- shows a cover photo, a venue picture, venue facts, outfit ideas
-- and an icon per moment. The couple writes them once, like the rest
-- of the page; the classic design ignores what it doesn't show.
--
-- Who sees what: unchanged rules. The tables stay behind row level
-- security for the team. Guests get photo paths only through
-- get_guest_page (a valid invitation link), and a path is no access
-- by itself: the bucket is private, so the server signs a short-lived
-- URL for it after the link has been checked. A path must sit in its
-- own wedding's folder (checked below), so a row can never point a
-- guest at another wedding's photo.
--
-- Additive only: nothing main reads is dropped or renamed. Existing
-- weddings keep the classic design.
-- ============================================================

-- ---------- helpers ----------
-- A list of up to three {title, text} items, each a locale map, with
-- a title present.
create or replace function public._titled_items_valid(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) <= 3
     and not exists (
       select 1
       from jsonb_array_elements(p) as i
       where jsonb_typeof(i) <> 'object'
          or not public._localized_text_valid(i -> 'title')
          or not public._localized_text_present(i -> 'title')
          or not public._localized_text_valid(i -> 'text')
          or exists (
            select 1 from jsonb_object_keys(i) as k
            where k not in ('title', 'text')
          )
     );
$$;

comment on function public._titled_items_valid(jsonb) is
  'True when a value is an array of at most 3 {title: locale map (present), text?: locale map} objects. Used by guest_pages.venue_facts and dress_looks.';

-- A photo path in the guest-page-photos bucket, inside the given
-- wedding's folder: "<wedding id>/<uuid>.<jpg|png|webp>".
create or replace function public._guest_photo_path_valid(p_path text, p_wedding_id uuid)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_path is null
     or (
          p_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
          and split_part(p_path, '/', 1) = p_wedding_id::text
        );
$$;

comment on function public._guest_photo_path_valid(text, uuid) is
  'True when a guest page photo path is null or "<wedding id>/<uuid>.<jpg|png|webp>" in that same wedding''s folder.';

revoke all on function public._titled_items_valid(jsonb) from public, anon;
revoke all on function public._guest_photo_path_valid(text, uuid) from public, anon;
grant execute on function public._titled_items_valid(jsonb) to authenticated;
grant execute on function public._guest_photo_path_valid(text, uuid) to authenticated;

-- ---------- guest_pages: template and the new content ----------
alter table public.guest_pages
  add column if not exists template    text not null default 'classic',
  add column if not exists venue_intro jsonb,
  add column if not exists venue_facts jsonb not null default '[]'::jsonb,
  add column if not exists dress_looks jsonb not null default '[]'::jsonb,
  add column if not exists dress_more  jsonb,
  add column if not exists cover_photo text,
  add column if not exists venue_photo text;

alter table public.guest_pages drop constraint if exists guest_pages_template_known;
alter table public.guest_pages
  add constraint guest_pages_template_known check (template in ('classic', 'medallion'));

alter table public.guest_pages drop constraint if exists guest_pages_template_content_valid;
alter table public.guest_pages
  add constraint guest_pages_template_content_valid check (
    public._localized_text_valid(venue_intro)
    and public._localized_text_valid(dress_more)
    and public._titled_items_valid(venue_facts)
    and public._titled_items_valid(dress_looks)
  );

alter table public.guest_pages drop constraint if exists guest_pages_photos_in_wedding;
alter table public.guest_pages
  add constraint guest_pages_photos_in_wedding check (
    public._guest_photo_path_valid(cover_photo, wedding_id)
    and public._guest_photo_path_valid(venue_photo, wedding_id)
  );

comment on column public.guest_pages.template is
  'Which design guests open: classic (faire-part in its envelope, then the page) or medallion (cover photo, date medallion, weekend road).';
comment on column public.guest_pages.cover_photo is
  'Path of the couple''s cover photo in the private guest-page-photos bucket, inside this wedding''s folder.';
comment on column public.guest_pages.venue_photo is
  'Path of the venue picture in the private guest-page-photos bucket, inside this wedding''s folder.';

-- ---------- guest_page_moments.icon ----------
alter table public.guest_page_moments
  add column if not exists icon text;

alter table public.guest_page_moments drop constraint if exists guest_page_moments_icon_known;
alter table public.guest_page_moments
  add constraint guest_page_moments_icon_known check (
    icon is null
    or icon in ('petanque', 'sunrise', 'rings', 'cocktail', 'dinner', 'gift', 'party', 'brunch')
  );

comment on column public.guest_page_moments.icon is
  'The line drawing shown beside the moment in the medallion design. Null: the page picks one from the title.';

-- ---------- storage: guest-page-photos ----------
-- Folder = wedding id. Read and written by the wedding's team only.
-- Guarded: a database without the storage schema (a stripped local
-- stack) still takes the rest of this migration.
create or replace function union_private.storage_wedding_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(coalesce(p_name, ''), '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

comment on function union_private.storage_wedding_id(text) is
  'The wedding a guest-page-photos object belongs to: its first folder, when that is a uuid. Null otherwise.';

revoke all on function union_private.storage_wedding_id(text) from public, anon;
grant execute on function union_private.storage_wedding_id(text) to authenticated;

do $storage$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema absent: guest-page-photos bucket not created';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('guest-page-photos', 'guest-page-photos', false, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update
    set public = false,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  execute 'drop policy if exists "Guest page photos readable by team members" on storage.objects';
  execute 'drop policy if exists "Guest page photos uploadable by team members" on storage.objects';
  execute 'drop policy if exists "Guest page photos updatable by team members" on storage.objects';
  execute 'drop policy if exists "Guest page photos deletable by team members" on storage.objects';

  execute $p$
    create policy "Guest page photos readable by team members"
      on storage.objects for select to authenticated
      using (
        bucket_id = 'guest-page-photos'
        and (select union_private.can_access_wedding(union_private.storage_wedding_id(name)))
      )
  $p$;
  execute $p$
    create policy "Guest page photos uploadable by team members"
      on storage.objects for insert to authenticated
      with check (
        bucket_id = 'guest-page-photos'
        and (select union_private.can_access_wedding(union_private.storage_wedding_id(name)))
      )
  $p$;
  execute $p$
    create policy "Guest page photos updatable by team members"
      on storage.objects for update to authenticated
      using (
        bucket_id = 'guest-page-photos'
        and (select union_private.can_access_wedding(union_private.storage_wedding_id(name)))
      )
      with check (
        bucket_id = 'guest-page-photos'
        and (select union_private.can_access_wedding(union_private.storage_wedding_id(name)))
      )
  $p$;
  execute $p$
    create policy "Guest page photos deletable by team members"
      on storage.objects for delete to authenticated
      using (
        bucket_id = 'guest-page-photos'
        and (select union_private.can_access_wedding(union_private.storage_wedding_id(name)))
      )
  $p$;
end
$storage$;

-- ---------- get_guest_page ----------
-- As before (20261103120000, days from 20261209160000), plus the
-- template, the new texts, the photo paths and each moment's icon.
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
          'title', m.title,
          'place', m.place,
          'note', m.note,
          'icon', m.icon
        )
        order by m.day, m.starts_at nulls first, m.created_at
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
