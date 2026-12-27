-- ============================================================
-- A programme moment may be set in a part of the day
--
-- What changes:
--   * guest_page_moments.day_part  'morning', 'afternoon' or 'evening', or
--                                  two in a row ('morning_afternoon',
--                                  'afternoon_evening': a Sunday brunch),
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
    day_part is null or day_part in ('morning', 'morning_afternoon', 'afternoon', 'afternoon_evening', 'evening')
  );

alter table public.guest_page_moments drop constraint if exists guest_page_moments_hour_or_part;
alter table public.guest_page_moments
  add constraint guest_page_moments_hour_or_part check (starts_at is null or day_part is null);

comment on column public.guest_page_moments.day_part is
  'Morning, afternoon, evening or two of them in a row, for a moment with no exact hour. Never set together with starts_at.';

-- get_guest_page is patched where the moments are read rather than
-- rewritten whole: other branches change it too, and theirs may reach
-- production before or after this one. Its grants stay as they are.
do $migration$
declare
  d text := pg_get_functiondef('public.get_guest_page(uuid)'::regprocedure);
  o text;
begin
  o := d;
  d := replace(d,
    '''starts_at'', to_char(m.starts_at, ''HH24:MI''),',
    '''starts_at'', to_char(m.starts_at, ''HH24:MI''),'
      || E'\n          ''day_part'', m.day_part,');
  if d = o then
    raise exception 'get_guest_page no longer has the expected starts_at line; patch this migration';
  end if;

  o := d;
  d := replace(d,
    'order by m.day, m.starts_at nulls first, m.created_at',
    'order by m.day, coalesce(m.starts_at, case m.day_part'
      || ' when ''morning'' then time ''06:00'''
      || ' when ''morning_afternoon'' then time ''06:00'''
      || ' when ''afternoon'' then time ''12:00'''
      || ' when ''afternoon_evening'' then time ''12:00'''
      || ' when ''evening'' then time ''18:00'''
      || ' end) nulls first, m.created_at');
  if d = o then
    raise exception 'get_guest_page no longer has the expected moments order; patch this migration';
  end if;

  execute d;
end
$migration$;
