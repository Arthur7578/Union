-- ============================================================
-- Seating plan: whose reply counts as "to seat" (#175)
--
-- What changes: seating_plans.count_maybe and count_pending. Guests who are
-- coming always count and those who declined never do; these two say whether
-- "maybe" and "no reply yet" count too.
--
-- Why: months before the wedding almost nobody has replied, and the couple
-- still wants to draft the whole plan. Closer to the day they go back to
-- "only those coming", and the page then lists the chairs of everyone who has
-- not confirmed. Choosing guest by guest is too long.
--
-- Both default to false: what the page did until now. Access is unchanged,
-- the policies of seating_plans (the wedding's team) cover the new columns.
-- Written directly, not by save_seating_plan(): it is a setting, not a change
-- to the plan, so it neither conflicts with one nor is undone with it.
-- Additive only: main keeps working with it applied.
-- ============================================================

alter table public.seating_plans
  add column if not exists count_maybe boolean not null default false,
  add column if not exists count_pending boolean not null default false;
