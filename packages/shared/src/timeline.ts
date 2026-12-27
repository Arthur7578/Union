/**
 * One timeline of the wedding (#187): the programme guests read and the
 * organisers' run sheet (setup, deliveries, arrivals) are the same list, each
 * moment saying who sees it. Only the moments guests see set the wedding's
 * dates; the database applies the same rule (first_day, last_day and
 * get_guest_page, migration 20261229090000_moment_visibility_run_sheet).
 *
 * Kept free of anything web-specific so the native app can reuse it.
 */
import { programmeDays, type WeddingDays } from "./weddingDates";

export const MOMENT_VISIBILITIES = ["organisers", "guests"] as const;
export type MomentVisibility = (typeof MOMENT_VISIBILITIES)[number];

/** Who sees a stored moment. A value this version does not know is kept from
 *  guests; none at all is a row from before the column, all for guests. */
export function momentVisibility(value: unknown): MomentVisibility {
  return value === undefined || value === null || value === "guests" ? "guests" : "organisers";
}

/** How organisers read the timeline: everything in order, only their side of
 *  it, or what guests see. */
export const TIMELINE_VIEWS = ["all", "organisers", "guests"] as const;
export type TimelineView = (typeof TIMELINE_VIEWS)[number];

export function isTimelineView(value: unknown): value is TimelineView {
  return typeof value === "string" && (TIMELINE_VIEWS as readonly string[]).includes(value);
}

type Seen = { visibility: MomentVisibility };

export function momentsInView<M extends Seen>(moments: readonly M[], view: TimelineView): M[] {
  return moments.filter((m) => view === "all" || m.visibility === view);
}

/** The wedding's dates a timeline gives: the moments guests see, only. */
export function timelineDays(moments: readonly (Seen & { day: string })[]): WeddingDays {
  return programmeDays(momentsInView(moments, "guests"));
}

const DAY_MINUTES = 24 * 60;

function minutesOf(time: string | null | undefined): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(time ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** When a moment ends, "HH:MM", and whether that is the next day. Null
 *  without an exact start or a duration. */
export function momentEnd(startsAt: string | null | undefined, duration: number | null | undefined): { time: string; nextDay: boolean } | null {
  const start = minutesOf(startsAt);
  if (start === null || !duration) return null;
  const end = start + duration;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { time: `${pad(Math.floor((end % DAY_MINUTES) / 60))}:${pad(end % 60)}`, nextDay: end >= DAY_MINUTES };
}

/** The minutes from a start to an end. An end at or before the start is the
 *  next day's: a party from 22:00 to 04:00 lasts six hours. */
export function minutesBetween(startsAt: string, endsAt: string): number | null {
  const [start, end] = [minutesOf(startsAt), minutesOf(endsAt)];
  if (start === null || end === null) return null;
  return end > start ? end - start : end - start + DAY_MINUTES;
}

// ---------- big steps, and the actions that serve them ----------

/** Whether a moment is a big step of the event: what the couple said, else
 *  what guests see is one and the rest is not. */
export function isStep(m: Seen & { is_step: boolean | null }): boolean {
  return m.is_step ?? m.visibility === "guests";
}

/** An action (`moment_id`) serves a step; `to_review`: the step moved since. */
export type StepLink = { moment_id: string; step_id: string; to_review: boolean };

type Linkable = Seen & { id: string; is_step: boolean | null };

export type StepGroup<M> = { step: M; actions: M[] };

/** The timeline read by step: each step with the actions that serve it, in
 *  the order given (an action serving two steps is under both), then the
 *  moments that are neither a step nor linked to one. */
export function groupBySteps<M extends Linkable>(moments: readonly M[], links: readonly StepLink[]): { steps: StepGroup<M>[]; loose: M[] } {
  const steps = moments.filter(isStep);
  const actions = moments.filter((m) => !isStep(m));
  const serves = (action: M, step: M) => links.some((l) => l.moment_id === action.id && l.step_id === step.id);
  return {
    steps: steps.map((step) => ({ step, actions: actions.filter((a) => serves(a, step)) })),
    loose: actions.filter((a) => !steps.some((step) => serves(a, step))),
  };
}

type Timed = { day: string; starts_at: string; day_part: string | null; duration_minutes: number | null };

/** Whether a step moved, so that its actions need another look. A first end
 *  given to it moves nothing. Same rule as the database's trigger
 *  (20261229100000_moment_steps). */
export function timeChanged(before: Timed, after: Timed): boolean {
  return (
    before.day !== after.day ||
    before.starts_at !== after.starts_at ||
    before.day_part !== after.day_part ||
    (before.duration_minutes !== null && before.duration_minutes !== after.duration_minutes)
  );
}
