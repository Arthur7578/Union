-- ============================================================
-- One timeline: moments guests see, and moments for organisers only (#187)
--
-- What changes:
--   * guest_page_moments.visibility        'guests' (the programme, as until
--                                          now) or 'organisers' (setup,
--                                          deliveries, arrivals, who to call).
--   * guest_page_moments.duration_minutes  how long it lasts. A duration, not
--                                          an end: moving the start moves the
--                                          end, and a party may cross midnight.
--   * guest_page_moments.team_note         a note for the organisers, apart
--                                          from `note`, which guests read.
--   * guest_page_moments.responsible       who sees to it, in the couple's words.
--   * guest_page_moments.supplier_id       the vendor it concerns, from the budget.
--   * get_guest_page                       sends the 'guests' moments only.
--   * first_day / last_day                 the wedding's dates come from the
--                                          'guests' moments only: a delivery
--                                          two days before does not move them.
--                                          get_invitation, the group link and
--                                          the access options read these two.
--
-- Why: the guests' programme and the organisers' run sheet describe the same
-- days and affect each other, so they are one list. The table and its ids stay.
--
-- What guests may read: visibility = 'guests', and of those the day, hour,
-- title, place, note and drawing, as before. The new columns are never sent,
-- whatever the visibility.
--
-- The column defaults to 'guests' because code that does not know it
-- (onboarding, the programme editor, the native app) writes the guests'
-- programme. The run sheet always says which one it means, and starts from
-- 'organisers'.
--
-- Access is unchanged: the new columns fall under the table's existing
-- policies (the wedding's team), and signed-out visitors have nothing here.
-- ============================================================

alter table public.guest_page_moments
  add column visibility text not null default 'guests'
    constraint guest_page_moments_visibility_known check (visibility in ('guests', 'organisers')),
  add column duration_minutes integer
    constraint guest_page_moments_duration_range check (duration_minutes between 1 and 1440),
  add column team_note text
    constraint guest_page_moments_team_note_length check (char_length(team_note) <= 1000),
  add column responsible text
    constraint guest_page_moments_responsible_length check (char_length(btrim(responsible)) between 1 and 80),
  add column supplier_id uuid,
  -- Both sides carry the wedding: a moment cannot name another couple's
  -- vendor. Removing the vendor keeps the moment.
  add constraint guest_page_moments_supplier_fkey
    foreign key (supplier_id, wedding_id) references public.budget_suppliers (id, wedding_id)
    on delete set null (supplier_id);

create index guest_page_moments_supplier_idx on public.guest_page_moments (supplier_id);

comment on table public.guest_page_moments is
  'The wedding''s timeline, one row per moment. Guests read those with visibility = guests, through get_guest_page only; their days are the wedding''s dates.';
comment on column public.guest_page_moments.visibility is
  'guests: in the programme guests read. organisers: never sent to a guest, and never sets the wedding''s dates.';
comment on column public.guest_page_moments.team_note is
  'For the organisers. Never sent to a guest, even when the moment is.';
comment on column public.guest_page_moments.day is
  'The moment''s date. The wedding runs from its earliest guest-visible moment''s day to its latest.';

-- ---------- the wedding's dates ----------
-- `create or replace` keeps the existing grants (authenticated only).
create or replace function public.first_day(w public.weddings)
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select min(m.day) from public.guest_page_moments m where m.wedding_id = w.id and m.visibility = 'guests';
$$;

create or replace function public.last_day(w public.weddings)
returns date
language sql
stable
security invoker
set search_path = ''
as $$
  select max(m.day) from public.guest_page_moments m where m.wedding_id = w.id and m.visibility = 'guests';
$$;

comment on function public.first_day(public.weddings) is
  'First day of the wedding: its earliest guest-visible moment. Null without one.';
comment on function public.last_day(public.weddings) is
  'Last day of the wedding: its latest guest-visible moment. Equals first_day for a single day.';

-- ---------- what guests read ----------
-- Patched where the moments are read, like the other migrations that touch
-- get_guest_page. Its grants stay as they are.
do $migration$
declare
  o text := pg_get_functiondef('public.get_guest_page(uuid)'::regprocedure);
  d text;
begin
  d := regexp_replace(o,
    '(from public\.guest_page_moments m\s+where m\.wedding_id = v_guest\.wedding_id)',
    E'\\1\n        and m.visibility = ''guests''');
  if d = o or (select count(*) from regexp_matches(d, 'guest_page_moments', 'g')) <> 1 then
    raise exception 'get_guest_page no longer reads the moments as expected; patch this migration';
  end if;
  execute d;
end
$migration$;
