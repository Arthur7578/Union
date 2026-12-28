import { isLocaleKey, isStep, resolveText, setTextForLocale, type DayPart, type LocalizedText } from "@union/shared";
import { fetchMoments, momentRow, newMoment, saveMoment, sortMoments, type EditableMoment } from "@/lib/momentsData";
import { isMany } from "./confirm";
import { missing } from "./missing";
import type { Scope } from "./server";
import { given, needChange, RefusedByUnion } from "./wedding";

const read = ({ supabase, wedding }: Scope) => fetchMoments(wedding.id, wedding.default_locale, supabase);

const momentView = (m: EditableMoment, locale: string) => ({
  id: m.id, day: m.day, starts_at: m.starts_at || null, day_part: m.day_part, duration_minutes: m.duration_minutes,
  title: resolveText(m.title, locale) ?? null, place: resolveText(m.place, locale) ?? null, note_for_guests: resolveText(m.note, locale) ?? null,
  guests_see_it: m.visibility === "guests", big_step: isStep(m),
  team_note: m.team_note || null, responsible: m.responsible || null,
});

export async function listMoments(scope: Scope) {
  return { moments: (await read(scope)).map((m) => momentView(m, scope.wedding.default_locale)) };
}

type Fields = {
  day?: string; title?: string; starts_at?: string | null; day_part?: DayPart | null; duration_minutes?: number | null;
  place?: string | null; team_note?: string | null; responsible?: string | null;
};

/** The moment with these fields, texts written in the couple's language. */
function withFields(m: EditableMoment, f: Fields, locale: string): EditableMoment {
  if (f.starts_at && f.day_part) throw new RefusedByUnion("Give starts_at or day_part, not both.");
  const next: EditableMoment = {
    ...m,
    ...given({ day: f.day, duration_minutes: f.duration_minutes }),
    ...(f.title !== undefined ? { title: setTextForLocale(m.title, locale, f.title) } : {}),
    ...(f.place !== undefined ? { place: setTextForLocale(m.place, locale, f.place ?? "") } : {}),
    ...(f.team_note !== undefined ? { team_note: f.team_note ?? "" } : {}),
    ...(f.responsible !== undefined ? { responsible: f.responsible ?? "" } : {}),
  };
  // An hour replaces a part of the day, and the other way round.
  if (f.starts_at !== undefined) Object.assign(next, { starts_at: f.starts_at ?? "", ...(f.starts_at ? { day_part: null } : {}) });
  if (f.day_part !== undefined) Object.assign(next, { day_part: f.day_part, ...(f.day_part ? { starts_at: "" } : {}) });
  if (!next.starts_at) {
    if (f.duration_minutes) throw new RefusedByUnion("A duration needs a start time (starts_at).");
    next.duration_minutes = null;
  }
  return next;
}

export async function addMoments(scope: Scope, input: { moments: (Fields & { day: string; title: string })[] }) {
  const { supabase, wedding } = scope;
  const added = input.moments.map((f) => withFields(newMoment(crypto.randomUUID(), "organisers", f.day), f, wedding.default_locale));
  if (isMany(added)) scope.confirm({ add_moments: sortMoments(added).map((m) => ({ ...momentView(m, wedding.default_locale), id: undefined })) });
  const { error } = await supabase.from("guest_page_moments").insert(added.map((m) => momentRow(wedding.id, m, wedding.default_locale)));
  if (error) throw error;
  return { added: sortMoments(added).map((m) => momentView(m, wedding.default_locale)) };
}

const otherLanguages = (text: LocalizedText, locale: string) => Object.keys(text).filter((key) => isLocaleKey(key) && key !== locale);

const pick = (view: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.map((key) => [key, view[key]]));

export async function updateMoment(scope: Scope, { moment_id, ...fields }: { moment_id: string } & Fields) {
  const { supabase, wedding } = scope;
  const locale = wedding.default_locale;
  needChange(given(fields));
  const was = (await read(scope)).find((m) => m.id === moment_id);
  if (!was) throw await missing(scope, moment_id, "No such moment in this wedding. get_timeline gives them.");
  const next = withFields(was, fields, locale);
  const [from, to] = [momentView(was, locale), momentView(next, locale)] as Record<string, unknown>[];
  const changed = Object.keys(to).filter((key) => JSON.stringify(to[key]) !== JSON.stringify(from[key]));
  if (from.guests_see_it) {
    scope.confirm({
      change_moment: from.title, from: pick(from, changed), to: pick(to, changed),
      warning: "Guests see this moment: a new day, time, title or place shows to them at once.",
    });
  }
  await saveMoment(wedding.id, was, next, locale, supabase);
  const left = [
    ...(fields.title !== undefined ? otherLanguages(was.title, locale) : []),
    ...(fields.place !== undefined ? otherLanguages(was.place, locale) : []),
  ];
  return {
    moment: momentView(next, locale),
    before: momentView(was, locale),
    ...(left.length ? { still_to_change_in_union: `The text in ${[...new Set(left)].join(", ")} was not changed.` } : {}),
  };
}
