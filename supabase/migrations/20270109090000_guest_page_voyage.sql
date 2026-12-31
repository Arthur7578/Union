-- =============================================================
-- A page made for one wedding: "voyage" (Margot and Arthur's own)
--
-- guest_pages.template says which design guests open; its check knew
-- 'classic', 'medallion' and 'carton'. This adds 'voyage', a page whose words
-- and drawings are one couple's: the app never offers it to anyone, and shows
-- it only where it is already on file (BESPOKE_PAGE_TEMPLATES in
-- packages/shared/src/guestPage.ts). It reads nothing new, so no column is
-- added, and access is unchanged: the table's RLS policies still decide who
-- writes it.
--
-- Safe before the merge: it only widens what the column accepts. The app
-- running today reads a look it doesn't know as 'classic'.
-- =============================================================

alter table public.guest_pages drop constraint if exists guest_pages_template_known;
alter table public.guest_pages
  add constraint guest_pages_template_known check (template in ('classic', 'medallion', 'carton', 'voyage'));

comment on column public.guest_pages.template is
  'Which design guests open: classic (faire-part in its envelope, then the page), medallion (cover photo, date medallion, weekend road), carton (the date, the photo that turns into the invitation card, the car along the landscape) or voyage (one couple''s own page: the car, the envelope, the weekend, the reply card).';
