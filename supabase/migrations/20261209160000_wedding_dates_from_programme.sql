-- Union v1 · The wedding's dates come from its programme
--
-- Until now three things set the dates, and guests could see three answers:
-- weddings.event_date ("Wedding date", the hub card and the countdown),
-- weddings.event_end_date ("Last day", only the invitation card), and the
-- programme's moments, placed -3..+3 days from event_date (the weekend
-- section), which could start before the first date or end after the last.
--
-- Now there is one source: each programme moment has its own date, and the
-- wedding runs from its first moment's day to its last. A single-day wedding
-- is a programme whose moments share one day. No moment, no date yet.
--
--   * guest_page_moments.day — the moment's date. Replaces day_offset; the
--     existing rows get event_date + day_offset. Moments of a wedding that had
--     no date cannot be placed and are deleted (no real wedding has any yet).
--   * Each wedding with a date keeps the range it showed: a "Programme to
--     come" moment is added on event_date when no moment is on or before it,
--     and on event_end_date when no moment is on or after it.
--   * weddings.event_date and weddings.event_end_date are dropped.
--   * public.first_day(weddings) and public.last_day(weddings): the range,
--     computed from the moments. PostgREST serves them as computed fields
--     (select=*,first_day,last_day); security invoker, so an organiser sees
--     only what the moments' own policy lets them see. Not granted to anon:
--     guests get the range from the RPCs below.
--   * get_invitation and get_wedding_by_join_code send wedding.first_day and
--     wedding.last_day instead of event_date / event_end_date;
--     get_guest_access_options sends wedding_first_day and sorts on it;
--     get_guest_page sends each moment's day instead of day_offset.
--
-- Not additive: it drops columns main's code reads. Apply it after merging
-- (Apply branch migrations, branch main with base = main's last commit
-- before the merge). There are no real users yet.

-- ---------- guest_page_moments.day ----------
alter table public.guest_page_moments
  add column if not exists day date;

update public.guest_page_moments m
set day = w.event_date + m.day_offset
from public.weddings w
where w.id = m.wedding_id
  and w.event_date is not null
  and m.day is null;

delete from public.guest_page_moments where day is null;

-- Keep each wedding's range: a placeholder at either end the programme does
-- not already reach.
insert into public.guest_page_moments (wedding_id, day, title)
select w.id, w.event_date, '{"en": "Programme to come", "fr": "Programme à venir"}'::jsonb
from public.weddings w
where w.event_date is not null
  and not exists (
    select 1 from public.guest_page_moments m
    where m.wedding_id = w.id and m.day <= w.event_date
  );

insert into public.guest_page_moments (wedding_id, day, title)
select w.id, w.event_end_date, '{"en": "Programme to come", "fr": "Programme à venir"}'::jsonb
from public.weddings w
where w.event_end_date is not null
  and not exists (
    select 1 from public.guest_page_moments m
    where m.wedding_id = w.id and m.day >= w.event_end_date
  );

alter table public.guest_page_moments
  alter column day set not null;

alter table public.guest_page_moments
  drop constraint if exists guest_page_moments_day_offset_range;
drop index if exists public.guest_page_moments_wedding_idx;
alter table public.guest_page_moments
  drop column if exists day_offset;

create index if not exists guest_page_moments_wedding_day_idx
  on public.guest_page_moments (wedding_id, day, starts_at);

comment on column public.guest_page_moments.day is
  'The moment''s date. The wedding runs from its earliest moment''s day to its latest.';
comment on table public.guest_page_moments is
  'The programme, one row per moment. Its days are the wedding''s dates. Guests read it through get_guest_page only.';

-- ---------- weddings: the date columns go ----------
alter table public.weddings
  drop constraint if exists weddings_event_end_date_order;
alter table public.weddings
  drop column if exists event_end_date,
  drop column if exists event_date;

-- ---------- first_day / last_day ----------
create or replace function public.first_day(w public.weddings)
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select min(m.day) from public.guest_page_moments m where m.wedding_id = w.id;
$$;

create or replace function public.last_day(w public.weddings)
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select max(m.day) from public.guest_page_moments m where m.wedding_id = w.id;
$$;

comment on function public.first_day(public.weddings) is
  'First day of the wedding: its earliest programme moment. Null with an empty programme.';
comment on function public.last_day(public.weddings) is
  'Last day of the wedding: its latest programme moment. Equals first_day for a single day.';

revoke execute on function public.first_day(public.weddings) from public, anon;
revoke execute on function public.last_day(public.weddings) from public, anon;
grant execute on function public.first_day(public.weddings) to authenticated;
grant execute on function public.last_day(public.weddings) to authenticated;

-- ---------- get_invitation ----------
-- Patched in place, like the other migrations that touch it.
do $migration$
declare
  d text := pg_get_functiondef('public.get_invitation(uuid)'::regprocedure);
begin
  if position('''first_day''' in d) > 0 then
    return;
  end if;

  d := replace(
    d,
    $a$'event_date',         v_wedding.event_date,
      'event_end_date',     v_wedding.event_end_date,$a$,
    $a$'first_day',          public.first_day(v_wedding),
      'last_day',           public.last_day(v_wedding),$a$
  );
  if position('event_date' in d) > 0 or position('''first_day''' in d) = 0 then
    raise exception 'get_invitation no longer has the expected wedding block; patch this migration';
  end if;

  execute d;
end
$migration$;

revoke all on function public.get_invitation(uuid) from public;
grant execute on function public.get_invitation(uuid) to anon, authenticated;

-- ---------- get_wedding_by_join_code ----------
-- As in 20261129120000_wedding_event_end_date, with first_day / last_day.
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
    'default_locale', w.default_locale
  )
  from public.weddings w
  where w.join_code = lower(trim(coalesce(p_join_code, '')));
$$;

revoke all on function public.get_wedding_by_join_code(text) from public;
grant execute on function public.get_wedding_by_join_code(text) to anon, authenticated;

-- ---------- get_guest_access_options ----------
do $migration$
declare
  d text := pg_get_functiondef('public.get_guest_access_options(text,text)'::regprocedure);
begin
  d := replace(d, $a$'wedding_event_date', w.event_date,$a$, $a$'wedding_first_day', public.first_day(w),$a$);
  d := replace(d, $a$order by w.event_date nulls last$a$, $a$order by public.first_day(w) nulls last$a$);
  if position('event_date' in d) > 0 then
    raise exception 'get_guest_access_options no longer reads event_date as expected; patch this migration';
  end if;
  execute d;
end
$migration$;

-- ---------- get_guest_page ----------
do $migration$
declare
  d text := pg_get_functiondef('public.get_guest_page(uuid)'::regprocedure);
begin
  d := replace(d, $a$'day_offset', m.day_offset,$a$, $a$'day', m.day,$a$);
  d := replace(d, $a$order by m.day_offset,$a$, $a$order by m.day,$a$);
  if position('day_offset' in d) > 0 then
    raise exception 'get_guest_page no longer reads day_offset as expected; patch this migration';
  end if;
  execute d;
end
$migration$;
