-- =============================================================
-- Which wedding has a page made for it
--
-- "voyage" (20270109090000) is one couple's own page. The app listed it with
-- the looks only while it was guest_pages.template: nobody could pick it in
-- the first place, and picking another look lost the way back. The wedding a
-- page was made for is now a fact of its own, apart from the look on file:
--
--   * guest_pages.bespoke_template   the page made for this wedding, null for
--                                    all the others.
--
-- The app reads it to offer that page and never writes it; it is set here, by
-- hand. It is no access rule (the table's RLS is unchanged, and the page's
-- drawings are public files), and no guest RPC returns it.
--
-- The last statement says it for Margot and Arthur's wedding. It changes
-- nothing in any other database, and does not change the look guests see:
-- that stays the couple's choice, on their "guest page" screen.
--
-- Safe before the merge: it adds a column main does not read.
-- =============================================================

alter table public.guest_pages add column if not exists bespoke_template text;

alter table public.guest_pages drop constraint if exists guest_pages_bespoke_template_known;
alter table public.guest_pages
  add constraint guest_pages_bespoke_template_known check (bespoke_template in ('voyage'));

comment on column public.guest_pages.bespoke_template is
  'The page drawn for this wedding alone, offered to it with the looks (null: none). Set by a migration, never by the app; the look guests see is still template.';

update public.guest_pages
   set bespoke_template = 'voyage'
 where wedding_id = '0e119f0c-ac15-49ea-a021-9de0c7e76776';
