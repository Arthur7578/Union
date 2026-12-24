-- =============================================================
-- A third look for the guest page: "carton" (Margot's invitation card)
--
-- The couple picks the look in Guests › Guest experience; the choice is kept
-- in guest_pages.template, whose check only knew 'classic' and 'medallion'.
-- This adds 'carton'. The new look shows content that already exists (photos,
-- venue line, moments, travel, looks, questions), so no column is added, and
-- access is unchanged: the table's RLS policies still decide who writes it.
--
-- Safe before the merge: it only widens what the column accepts. The app
-- running today reads a look it doesn't know as 'classic'.
-- =============================================================

alter table public.guest_pages drop constraint if exists guest_pages_template_known;
alter table public.guest_pages
  add constraint guest_pages_template_known check (template in ('classic', 'medallion', 'carton'));

comment on column public.guest_pages.template is
  'Which design guests open: classic (faire-part in its envelope, then the page), medallion (cover photo, date medallion, weekend road) or carton (the date, the photo that turns into the invitation card, the car along the landscape).';
