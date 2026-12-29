/**
 * What the caterer needs from the guest list (headcount, children, dietary
 * needs) and the whole list as a spreadsheet file. Pure, so the native app
 * can reuse it if it restarts.
 */

/** A form response's answers, keyed by question id (as `FormAnswers`). */
type Answers = Record<string, string | string[]>;

/** The RSVP's own dietary question (the primary RSVP form's id for it). */
export const RSVP_DIET_ANSWER_ID = "union-rsvp-dietary";

/** The RSVP's own "anything else?" question, where a guest leaves a message. */
export const RSVP_NOTE_ANSWER_ID = "union-rsvp-note";

/** Under this age a guest counts as a child for the caterer. */
export const CHILD_AGE_LIMIT = 18;

export type ExportGuest = {
  id: string;
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  guest_group?: string | null;
  role?: string | null;
  age_years?: number | null;
  seating_table_id?: string | null;
  groups?: ReadonlyArray<{ name: string }> | null;
  rsvps?: { status?: string | null; dietary_notes?: string | null } | null;
};

function fullName(g: ExportGuest): string {
  return [g.first_name, g.last_name].filter((p) => p && p.trim()).join(" ");
}

function replyOf(g: ExportGuest): string {
  return g.rsvps?.status ?? "pending";
}

/**
 * Each guest's dietary note: the answer to the RSVP's dietary question, else
 * the note saved before the RSVP asked it through the form
 * (`rsvps.dietary_notes`). Blank answers count as none.
 */
export function guestDiets(
  guests: readonly ExportGuest[],
  rsvpAnswers: ReadonlyMap<string, Answers>,
): Map<string, string> {
  return answersOr(guests, rsvpAnswers, RSVP_DIET_ANSWER_ID, (g) => g.rsvps?.dietary_notes);
}

/**
 * Each guest's message: the answer to the RSVP's "anything else?" question,
 * else the one saved before the RSVP asked it through the form
 * (`rsvps.message`, which no reply writes any more).
 */
export function guestMessages<G extends { id: string; rsvps?: { message?: string | null } | null }>(
  guests: readonly G[],
  rsvpAnswers: ReadonlyMap<string, Answers>,
): Map<string, string> {
  return answersOr(guests, rsvpAnswers, RSVP_NOTE_ANSWER_ID, (g) => g.rsvps?.message);
}

function answersOr<G extends { id: string }>(
  guests: readonly G[],
  rsvpAnswers: ReadonlyMap<string, Answers>,
  question: string,
  older: (guest: G) => string | null | undefined,
): Map<string, string> {
  const found = new Map<string, string>();
  for (const g of guests) {
    const answer = rsvpAnswers.get(g.id)?.[question];
    const fromForm = (Array.isArray(answer) ? answer.join(", ") : answer ?? "").trim();
    const text = fromForm || (older(g) ?? "").trim();
    if (text) found.set(g.id, text);
  }
  return found;
}

export type CateringSummary = {
  coming: number;
  maybe: number;
  /** Coming guests under CHILD_AGE_LIMIT, among those whose age is on file. */
  childrenComing: number;
  /** Coming guests with no age on file: the children count can't see them. */
  comingAgeUnknown: number;
  /** Coming and maybe guests with a dietary note, coming first, then by name. */
  diets: Array<{ guestId: string; name: string; note: string; reply: "attending" | "maybe" }>;
};

export function cateringSummary(
  guests: readonly ExportGuest[],
  diets: ReadonlyMap<string, string>,
): CateringSummary {
  let coming = 0;
  let maybe = 0;
  let childrenComing = 0;
  let comingAgeUnknown = 0;
  const list: CateringSummary["diets"] = [];
  for (const g of guests) {
    const reply = replyOf(g);
    if (reply === "attending") {
      coming += 1;
      if (g.age_years == null) comingAgeUnknown += 1;
      else if (g.age_years < CHILD_AGE_LIMIT) childrenComing += 1;
    } else if (reply === "maybe") {
      maybe += 1;
    } else {
      continue;
    }
    const note = diets.get(g.id);
    if (note) list.push({ guestId: g.id, name: fullName(g), note, reply });
  }
  list.sort((a, b) =>
    a.reply === b.reply ? a.name.localeCompare(b.name) : a.reply === "attending" ? -1 : 1,
  );
  return { coming, maybe, childrenComing, comingAgeUnknown, diets: list };
}

export type CsvLabels = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  groups: string;
  role: string;
  reply: string;
  age: string;
  table: string;
  diet: string;
  /** The word for each reply, in the couple's language. */
  replies: Record<"attending" | "maybe" | "declined" | "pending", string>;
};

/**
 * A cell as a spreadsheet reads it: quoted when it holds the separator, a
 * quote or a line break. A cell that starts like a formula (=, +, -, @) gets
 * a leading apostrophe, so a guest's name can't run as one when the file is
 * opened (CSV injection).
 */
function cell(value: string, separator: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  if (v.includes(separator) || /["\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

/**
 * The guest list as CSV, one row per guest, in the order given. French
 * spreadsheets expect `;` between cells (the comma is their decimal mark),
 * so the caller passes the separator for the couple's language. Starts with
 * a byte-order mark so Excel reads accents as UTF-8.
 */
export function guestsCsv(
  guests: readonly ExportGuest[],
  opts: {
    labels: CsvLabels;
    diets: ReadonlyMap<string, string>;
    tableNames: ReadonlyMap<string, string>;
    separator: "," | ";";
  },
): string {
  const { labels: l, diets, tableNames, separator } = opts;
  const header = [l.firstName, l.lastName, l.email, l.phone, l.groups, l.role, l.reply, l.age, l.table, l.diet];
  const rows = guests.map((g) => {
    const names = (g.groups ?? []).map((x) => x.name);
    if (g.guest_group && !names.includes(g.guest_group)) names.unshift(g.guest_group);
    const reply = replyOf(g) as keyof CsvLabels["replies"];
    return [
      g.first_name,
      g.last_name ?? "",
      g.email ?? "",
      g.phone ?? "",
      names.join(", "),
      g.role ?? "",
      l.replies[reply] ?? reply,
      g.age_years == null ? "" : String(g.age_years),
      g.seating_table_id ? (tableNames.get(g.seating_table_id) ?? "") : "",
      diets.get(g.id) ?? "",
    ];
  });
  return "\uFEFF" + [header, ...rows].map((r) => r.map((c) => cell(c, separator)).join(separator)).join("\r\n") + "\r\n";
}
