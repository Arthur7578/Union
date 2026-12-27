-- Where to stay, in the guest's language, and the shuttle on the Carton look.
--
--   * guest_pages.stays_intro   a line above the places to stay.
--   * room_blocks.guest_name    the place's name and a few words about it,
--     room_blocks.guest_text    per language. A place's own name and price
--                               line are one plain text, so guests reading in
--                               another language got them untranslated. They
--                               still show wherever these are empty.
--   * get_guest_page            returns the three, and gives the shuttle to
--                               every guest when the couple's look is Carton:
--                               there it helps decide whether to come. On the
--                               other looks it still waits for a yes.
--
-- Access is unchanged: the columns fall under each table's existing policies
-- (the couple and their co-organisers), and guests read them only through
-- get_guest_page, which keeps its token check and its grants. The couple's
-- own note on a place, its status and its rooms still never leave the server.

alter table public.guest_pages
  add column if not exists stays_intro jsonb;
alter table public.guest_pages drop constraint if exists guest_pages_stays_intro_valid;
alter table public.guest_pages
  add constraint guest_pages_stays_intro_valid check (public._localized_text_valid(stays_intro));

alter table public.room_blocks
  add column if not exists guest_name jsonb,
  add column if not exists guest_text jsonb;
alter table public.room_blocks drop constraint if exists room_blocks_guest_name_valid;
alter table public.room_blocks drop constraint if exists room_blocks_guest_text_valid;
alter table public.room_blocks
  add constraint room_blocks_guest_name_valid check (public._localized_text_valid(guest_name)),
  add constraint room_blocks_guest_text_valid check (public._localized_text_valid(guest_text));

comment on column public.guest_pages.stays_intro is
  'A line above the places to stay on the guest page, per language.';
comment on column public.room_blocks.guest_name is
  'The place''s name as guests read it, per language. Empty: `name`.';
comment on column public.room_blocks.guest_text is
  'A few words about the place for guests, per language. Empty: `price_note`.';

-- Patched in place from its live definition, so that a change to another part
-- of it (the programme's) can land before or after this one.
do $migration$
declare
  d text := pg_get_functiondef('public.get_guest_page(uuid)'::regprocedure);
  o text;
begin
  o := d;
  d := replace(d,
    '''shuttle'', case when v_attending then p.shuttle end,',
    '''shuttle'', case when v_attending or p.template = ''carton'' then p.shuttle end,'
      || E'\n        ''stays_intro'', p.stays_intro,');
  if d = o then
    raise exception 'get_guest_page no longer has the expected shuttle line; patch this migration';
  end if;

  o := d;
  d := replace(d,
    'jsonb_build_object(''id'', b.id, ''name'', b.name, ''price_note'', b.price_note)',
    'jsonb_build_object(''id'', b.id, ''name'', b.name, ''price_note'', b.price_note)'
      || E'\n          || jsonb_strip_nulls(jsonb_build_object(''guest_name'', b.guest_name, ''guest_text'', b.guest_text))');
  if d = o then
    raise exception 'get_guest_page no longer has the expected stays block; patch this migration';
  end if;

  execute d;
end
$migration$;

comment on function public.get_guest_page(uuid) is
  'The couple''s guest page content one invitation link may read: page texts (shuttle only after a household yes, except on the carton look), template, venue facts, outfit ideas, photo paths (private bucket, signed by the server), moments with their icon, FAQ, and stays (name, price line and guest texts only).';
