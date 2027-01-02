-- =============================================================
-- The look "voyage" is called "provence" in the database too
--
-- Margot and Arthur's own page is called « Provence » on screen: "voyage" is
-- already the word for guests' travel in Union. The code and the files now say
-- provence as well, and guest_pages follows: the value is renamed in both
-- columns that can hold it (template, the look guests see; bespoke_template,
-- the page made for this wedding), and their checks no longer know the old
-- one. It matches what the two earlier migrations (20270109090000,
-- 20270109100000) set up; nothing else about the page changes, and access is
-- the same: the table's RLS policies still decide who writes it.
--
-- Safe before the merge: the app running today knows neither name and reads
-- both as 'classic'. To apply before merging: without it, the new code would
-- not recognise the value on file, and guests would see 'classic'.
-- =============================================================

alter table public.guest_pages drop constraint if exists guest_pages_template_known;
alter table public.guest_pages drop constraint if exists guest_pages_bespoke_template_known;

update public.guest_pages
   set template = case when template = 'voyage' then 'provence' else template end,
       bespoke_template = case when bespoke_template = 'voyage' then 'provence' else bespoke_template end
 where template = 'voyage' or bespoke_template = 'voyage';

alter table public.guest_pages
  add constraint guest_pages_template_known check (template in ('classic', 'medallion', 'carton', 'provence'));
alter table public.guest_pages
  add constraint guest_pages_bespoke_template_known check (bespoke_template in ('provence'));

comment on column public.guest_pages.template is
  'Which design guests open: classic (faire-part in its envelope, then the page), medallion (cover photo, date medallion, weekend road), carton (the date, the photo that turns into the invitation card, the car along the landscape) or provence (one couple''s own page: the vintage car, the estate, the weekend, the reply card).';
