-- ============================================================
-- The group link follows the look of the guest page
--
-- What changes:
--   * get_wedding_by_join_code  also returns `template`, the look the couple
--                               chose for their guest page ('classic' when
--                               they never chose one).
--
-- Why: the group link opened on the classic invitation card whatever the
-- look, then sent the guest to a page in another design. Knowing the look,
-- it leaves the opening to the page itself under the other ones.
--
-- Additive: main's code ignores the new key. Access is unchanged: the
-- function still answers only to a known join code and keeps its grants, and
-- the name of a look says nothing about the wedding.
-- ============================================================

-- As in 20261209160000_wedding_dates_from_programme, plus template.
create or replace function public.get_wedding_by_join_code(p_join_code text)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  select jsonb_build_object(
    'partner_one', w.partner_one,
    'partner_two', w.partner_two,
    'first_day', public.first_day(w),
    'last_day', public.last_day(w),
    'venue_name', public._wedding_venue_name(w),
    'address_visibility', w.address_visibility,
    'address', public._wedding_address(w),
    'faire_part_copy', w.faire_part_copy,
    'guest_join_auth_mode', w.guest_join_auth_mode,
    'default_locale', w.default_locale,
    'template', coalesce(
      (select p.template from public.guest_pages p where p.wedding_id = w.id),
      'classic'
    )
  )
  from public.weddings w
  where w.join_code = lower(trim(coalesce(p_join_code, '')));
$$;

revoke all on function public.get_wedding_by_join_code(text) from public;
grant execute on function public.get_wedding_by_join_code(text) to anon, authenticated;
