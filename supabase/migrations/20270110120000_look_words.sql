-- =============================================================
-- The couple rewrite the sentences a look says by itself
--
-- A look drawn with words of its own (Provence) says them between the couple's
-- parts: the welcome in the car, the question on the reply card, what it says
-- after a yes or a no. They were only in the drawing's files.
--
--   * guest_pages.look_words   {"<look>": {"<sentence>": {"fr": …, "en": …}}},
--     kept per look, so changing the look loses nothing. Empty: the author's
--     words. Which sentences exist is packages/shared/src/lookWords.ts.
--   * _guest_page_content      sends those of the look guests open, on both
--     links; patched from its live definition, its access is unchanged (no
--     role calls it directly).
--
-- Who writes it: the same people as the rest of the row, by the table's RLS
-- policy (the wedding's organisers). Additive: main does not read the column.
-- =============================================================

alter table public.guest_pages
  add column if not exists look_words jsonb not null default '{}'::jsonb;

alter table public.guest_pages drop constraint if exists guest_pages_look_words_shape;
alter table public.guest_pages
  add constraint guest_pages_look_words_shape
  check (jsonb_typeof(look_words) = 'object' and pg_column_size(look_words) <= 60000);

comment on column public.guest_pages.look_words is
  'The sentences of a look the couple rewrote: look, then sentence, then language. Empty keeps the look''s own words.';

do $migration$
declare
  d   text := pg_get_functiondef('public._guest_page_content(uuid, boolean)'::regprocedure);
  was text := d;
begin
  if position('look_words' in d) > 0 then
    return;
  end if;
  d := regexp_replace(
    d,
    $a$('venue_photo',\s*p\.venue_photo)$a$,
    $a$\1,
        'look_words', coalesce(p.look_words -> p.template, '{}'::jsonb)$a$
  );
  if d = was then
    raise exception '_guest_page_content no longer has the expected page block; patch this migration';
  end if;
  execute d;
end
$migration$;
