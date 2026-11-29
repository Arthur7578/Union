-- Union v1 · Last day of a wedding that lasts more than one
--
-- The invitation card writes "11 — 13 juin 2027" for a wedding over several
-- days. The wedding only had its first day (event_date); this adds the last.
--
--   * weddings.event_end_date — null for a single-day wedding. When set it
--     needs an event_date and is not before it (the same day is a single day
--     and is stored as null by the app, but is allowed here).
--   * get_invitation and get_wedding_by_join_code carry it as
--     wedding.event_end_date, next to event_date.
--
-- Purely additive: nothing main still uses is dropped or renamed.

alter table public.weddings
  add column if not exists event_end_date date;

alter table public.weddings
  drop constraint if exists weddings_event_end_date_order;
alter table public.weddings
  add constraint weddings_event_end_date_order
  check (
    event_end_date is null
    or (event_date is not null and event_end_date >= event_date)
  );

comment on column public.weddings.event_end_date is
  'Last day of a wedding that lasts more than one day; null for a single day. Never before event_date.';

-- ---------- get_invitation ----------
-- Patched in place, like the other migrations that touch it: the definition
-- the database runs is the sum of several files.
do $migration$
declare
  d text := pg_get_functiondef('public.get_invitation(uuid)'::regprocedure);
begin
  if position('event_end_date' in d) > 0 then
    return;
  end if;

  d := replace(
    d,
    $a$'event_date',         v_wedding.event_date,$a$,
    $a$'event_date',         v_wedding.event_date,
      'event_end_date',     v_wedding.event_end_date,$a$
  );
  if position('event_end_date' in d) = 0 then
    raise exception 'get_invitation no longer has the expected wedding block; patch this migration';
  end if;

  execute d;
end
$migration$;

revoke all on function public.get_invitation(uuid) from public;
grant execute on function public.get_invitation(uuid) to anon, authenticated;

-- ---------- get_wedding_by_join_code ----------
-- As in 20261013120000_faire_part_copy, plus 'event_end_date'.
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
    'event_date', w.event_date,
    'event_end_date', w.event_end_date,
    'venue_name', public._wedding_venue_name(w),
    'address_visibility', w.address_visibility,
    'address', public._wedding_address(w),
    'faire_part_copy', w.faire_part_copy,
    'guest_join_auth_mode', w.guest_join_auth_mode,
    'default_locale', w.default_locale
  )
  from public.weddings w
  where w.join_code = lower(trim(coalesce(p_join_code, '')));
$$;

revoke all on function public.get_wedding_by_join_code(text) from public;
grant execute on function public.get_wedding_by_join_code(text) to anon, authenticated;
