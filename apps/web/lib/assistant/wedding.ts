import { COUPLE_IDS, type UnionClient } from "@union/shared";

/** Said to the assistant as written: what to do instead. A tool that changes
 *  something adds that nothing is saved, unless `mayBeSaved`. */
export class RefusedByUnion extends Error {
  constructor(message: string, readonly mayBeSaved = false) {
    super(message);
  }
}

export type AssistantWedding = {
  id: string;
  partner_one: string | null;
  partner_two: string | null;
  first_day: string | null;
  last_day: string | null;
  venue_name: string | null;
  city: string | null;
  default_locale: string;
  guest_count_target: number | null;
  allow_rsvp_maybe: boolean;
  my_name: string | null;
  my_role: string;
  /** Which of the couple the person is; null: neither, or not said in Union. */
  my_partner: number | null;
};

/** A wedding as told to the assistant, with who "I" and "me" are on it. */
export function weddingView({ my_name, my_role, my_partner, ...wedding }: AssistantWedding) {
  return { ...wedding, you: { name: my_name, role: my_role, person_id: my_partner ? COUPLE_IDS[my_partner - 1] : null } };
}

export async function weddings(supabase: UnionClient): Promise<AssistantWedding[]> {
  const { data, error } = await supabase.rpc("assistant_weddings");
  if (error) throw error;
  return data ?? [];
}

/** The one asked for, or the only one. Never a guess between two. */
export async function pickWedding(supabase: UnionClient, id: string | undefined): Promise<AssistantWedding> {
  const all = await weddings(supabase);
  if (id) {
    const found = all.find((w) => w.id === id);
    if (!found) throw new RefusedByUnion("No such wedding for this person. list_weddings gives theirs.");
    return found;
  }
  if (!all.length) throw new RefusedByUnion("This person has no wedding in Union yet. They create one by signing in to Union.");
  if (all.length > 1) {
    const names = all.map((w) => `${[w.partner_one, w.partner_two].filter(Boolean).join(" & ") || "Unnamed"} (${w.id})`).join("; ");
    throw new RefusedByUnion(`This person organises several weddings. Ask which one, then pass wedding_id: ${names}`);
  }
  return all[0];
}

/** Only the fields that were given, so what is not mentioned stays. */
export function given<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) as Partial<T>;
}

/** A new row as shown in a recap: what it says, not its empty columns. */
export const recapOf = (row: object) =>
  Object.fromEntries(Object.entries(row).filter(([key, value]) => key !== "wedding_id" && value !== null && value !== undefined));

/** What the changed fields held before. */
export const before = <T extends object>(row: T, patch: object) =>
  Object.fromEntries(Object.keys(patch).map((key) => [key, (row as Record<string, unknown>)[key] ?? null]));

export function needChange(patch: object): void {
  if (!Object.keys(patch).length) throw new RefusedByUnion("Nothing to change: give at least one field.");
}

export const fold = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
