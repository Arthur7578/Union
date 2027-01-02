import type { Json } from "@union/shared";
import { isMany } from "./confirm";
import { readBudget } from "@/lib/budgetRead";
import { lineView, offerView, vendorView } from "./budget";
import { guestView, readGuests } from "./guests";
import { missing } from "./missing";
import type { Scope } from "./server";
import { sleepingPlaces } from "./stays";
import { readTasks, taskView } from "./tasks";
import { listMoments } from "./timeline";
import { RefusedByUnion } from "./wedding";

export const REMOVABLE = ["task", "guest", "budget_line", "moment", "offer", "vendor"] as const;
type Removable = (typeof REMOVABLE)[number];

/** What the person should know before it goes, as the database found it. */
const CAUTIONS: Record<string, string> = {
  not_added_by_you: "not added through this person's assistant in the last 30 days: typed in Union, or added by someone else",
  replied: "has replied: the reply goes too",
  has_offers: "has vendors' offers: those for this line alone go too",
  has_payments: "has payments: they stay, no longer tied to it",
  chosen: "is the offer chosen",
  seen_by_guests: "is shown to guests: it disappears from their page at once",
};
/** The same facts, said of a vendor. */
const VENDOR_CAUTIONS: Record<string, string> = {
  has_offers: "has offers: they go too",
  chosen: "one of their offers is chosen",
  has_contacts: "has people to call: they go too",
};
const REFUSED: Record<string, string> = {
  not_found: "is not in this wedding, or is no longer there",
  signed: "is signed or covered by a signed offer: the signature is taken back in Union first",
  has_payments: "has a payment noted: it is removed in Union first",
};

/** Removes entries, all or none (assistant_remove, 20270104100000). What this
 *  person added through an assistant and nobody built on goes at once; the
 *  rest once they said yes to what the recap warns of. */
export async function removeEntries(scope: Scope, { kind, ids }: { kind: Removable; ids: string[] }) {
  const ask = async (mode: "look" | "if_clear" | "confirmed") => {
    const { data, error } = await scope.supabase.rpc("assistant_remove", { p_wedding_id: scope.wedding.id, p_kind: kind, p_ids: ids, p_mode: mode });
    if (error) throw error;
    const kept = data.filter((row) => row.refused);
    if (kept.length) {
      if (kept.length === 1 && kept[0].refused === "not_found") {
        throw await missing(scope, kept[0].id, `Nothing was removed: ${kept[0].id} ${REFUSED.not_found}. Do not mark it done or empty it instead.`);
      }
      const reasons = kept.map((row) => `${nameOf(row.details) ?? row.id} ${REFUSED[row.refused!] ?? row.refused}`).join("; ");
      throw new RefusedByUnion(`Nothing was removed: ${reasons}. Do not mark it done or empty it instead.`);
    }
    return data;
  };
  const found = await ask("look");
  const weighs = isMany(found) || found.some((row) => row.cautions.length);
  if (weighs) {
    scope.confirm({
      remove: kind,
      entries: found.map((row) => ({ ...(row.details as object), ...(row.cautions.length ? { warning: row.cautions.map((c) => (kind === "vendor" ? VENDOR_CAUTIONS[c] : undefined) ?? CAUTIONS[c] ?? c) } : {}) })),
    });
  }
  const removed = await ask(weighs ? "confirmed" : "if_clear");
  if (!weighs && removed.some((row) => row.cautions.length)) throw new RefusedByUnion("Nothing was removed: someone just worked on it. Make the call again to see what changed.");
  return { removed: removed.map((row) => ({ id: row.id, ...(row.details as object) })), can_be_undone_for_days: 30 };
}

const nameOf = (details: unknown) => (details as { name?: string } | null)?.name ?? null;

type Change = Awaited<ReturnType<typeof changesOf>>[number];

async function changesOf({ supabase, wedding }: Scope) {
  const { data, error } = await supabase.rpc("assistant_changes", { p_wedding_id: wedding.id });
  if (error) throw error;
  return data;
}

type Sleeping = Awaited<ReturnType<typeof sleepingPlaces>>;
const LODGING = ["room_block_id", "stay_room_id", "stay_bed_id", "own_lodging"];

/** Whether it moved someone's bed. */
const movedBed = (c: Change) =>
  (c.kind === "guest" || c.kind === "couple_stay") && c.action === "changed" && [c.was, c.became].some((v) => !!v && typeof v === "object" && LODGING.some((key) => key in v));

/** The names of places, rooms and beds, only when a change speaks of them. */
const sleepingFor = (scope: Scope, changes: readonly Change[]) => (changes.some(movedBed) ? sleepingPlaces(scope) : null);

/** The lines an offer covers, by id: where each delivery stands is not said.
 *  A place, a room and a bed by name, so that a recap can be read. */
function shown(value: Json | null, sleeping: Sleeping | null) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const { lines, room_block_id, stay_room_id, stay_bed_id, ...rest } = value;
  const name = (names: ReadonlyMap<string, string> | undefined, id: Json) => (id === null ? null : (names?.get(id as string) ?? "deleted since"));
  return {
    ...rest,
    ...(lines ? { line_ids: Object.keys(lines as object) } : {}),
    ...(room_block_id !== undefined ? { place: name(sleeping?.places, room_block_id) } : {}),
    ...(stay_room_id !== undefined ? { room: name(sleeping?.rooms, stay_room_id) } : {}),
    ...(stay_bed_id !== undefined ? { bed: name(sleeping?.beds, stay_bed_id) } : {}),
  };
}

/** Why undoing it now would leave it as it is. Said by the database, with the
 *  rule undo_changes follows. What a later change of this list wrote over can
 *  still go back, along with that later one. */
function blockedBy(c: Change, changes: readonly Change[]) {
  if (!c.blocked) return null;
  // Newest first: what comes before it in the list was made after it.
  const later = c.blocked === "changed_since" && changes.slice(0, changes.indexOf(c)).some((x) => x.row_id === c.row_id && x.kind === c.kind);
  return later ? "changed again since by a later change in this list: undo both together" : (NOT_UNDONE[c.blocked] ?? c.blocked);
}

const changeView = (c: Change, sleeping: Sleeping | null) => ({
  change_id: c.activity_id, call: c.batch, action: c.action, kind: c.kind, name: c.name, assistant: c.via, at: c.made_at,
  ...(c.action === "changed" ? { from: shown(c.was, sleeping), to: shown(c.became, sleeping) } : {}),
});

/** What this person's assistants did and can still undo, newest first. */
export async function recentChanges(scope: Scope) {
  const changes = await changesOf(scope);
  const sleeping = await sleepingFor(scope, changes);
  return {
    changes: changes.map((c) => {
      const cannot_be_undone = blockedBy(c, changes);
      return { ...changeView(c, sleeping), ...(cannot_be_undone ? { cannot_be_undone } : {}) };
    }),
  };
}

const NOT_UNDONE: Record<string, string> = {
  not_found: "not a change this person's assistant made in the last 30 days",
  already_undone: "already undone",
  gone: "deleted since",
  changed_since: "someone changed it since: their version is kept",
  replied: "the guest has replied since",
  has_offers: "it has offers now",
  has_payments: "it has payments now",
  chosen: "the offer was chosen since",
  signed: "it was signed since",
  seen_by_guests: "it is shown to guests now",
};

/** Each entry as it now stands, by the change that was undone, and the partners
 *  it left apart. Null: it is no longer there, as when what was added was undone. */
async function entriesNow(scope: Scope, changes: readonly Change[], guestOfReply: ReadonlyMap<string, string>) {
  const kinds = new Set(changes.map((c) => c.kind));
  const [tasks, guests, budget, moments, sleeping] = await Promise.all([
    kinds.has("task") ? readTasks(scope) : null,
    kinds.has("guest") || kinds.has("reply") ? readGuests(scope) : null,
    ["budget_line", "offer", "vendor"].some((kind) => kinds.has(kind)) ? readBudget(scope.supabase, scope.wedding.id) : null,
    kinds.has("moment") ? listMoments(scope) : null,
    sleepingFor(scope, changes),
  ]);
  const seen = <T extends { id: string }>(list: readonly T[] | undefined, id: string | undefined, view: (entry: T) => object) => {
    const entry = list?.find((e) => e.id === id);
    return entry ? view(entry) : null;
  };
  const now: Record<string, (id: string) => object | null> = {
    task: (id) => seen(tasks ?? [], id, (t) => taskView(t, scope.today)),
    guest: (id) => seen(guests?.list, id, (g) => guestView(g, guests!.diets)),
    reply: (id) => seen(guests?.list, guestOfReply.get(id), (g) => guestView(g, guests!.diets)),
    budget_line: (id) => seen(budget?.lines, id, (l) => lineView(budget!, l)),
    offer: (id) => seen(budget?.quotes, id, (q) => offerView(budget!, q)),
    vendor: (id) => seen(budget?.suppliers, id, (s) => vendorView(budget!, s)),
    couple_stay: (id) => sleeping?.couple.get(id) ?? null,
    moment: (id) => seen(moments?.moments, id, (m) => m),
  };
  const entries = new Map(changes.map((c) => {
    const entry = now[c.kind]?.(c.row_id) ?? null;
    return [c.activity_id, entry && movedBed(c) ? { ...entry, sleeps: sleeping?.of.get((entry as { id: string }).id) ?? null } : entry];
  }));
  const moved = changes.filter(movedBed).flatMap((c) => (entries.get(c.activity_id) as { id: string } | null)?.id ?? []);
  return { entries, partners: moved.length && sleeping ? sleeping.partnerNotes(moved) : {} };
}

export async function undoChanges(scope: Scope, { change_ids }: { change_ids: string[] }) {
  const asked = (await changesOf(scope)).filter((c) => change_ids.includes(c.activity_id));
  const sleeping = isMany(change_ids) ? await sleepingFor(scope, asked) : null;
  const named = new Map(asked.map((c) => [c.activity_id, changeView(c, sleeping)]));
  if (isMany(change_ids)) scope.confirm({ undo: change_ids.map((id) => named.get(id) ?? { change_id: id }) });
  // Whose reply it is, asked first: undoing a first reply leaves none.
  const replies = asked.filter((c) => c.kind === "reply").map((c) => c.row_id);
  const guestOfReply = new Map<string, string>();
  if (replies.length) {
    const { data, error } = await scope.supabase.from("rsvps").select("id, guest_id").in("id", replies);
    if (error) throw error;
    for (const r of data) guestOfReply.set(r.id, r.guest_id);
  }
  const { data, error } = await scope.supabase.rpc("undo_assistant_changes", { p_wedding_id: scope.wedding.id, p_activity_ids: change_ids });
  if (error) throw error;
  const view = (id: string) => {
    const c = named.get(id);
    return { change_id: id, ...(c ? { action: c.action, kind: c.kind, name: c.name } : {}) };
  };
  const undone = new Set(data.filter((r) => !r.reason).map((r) => r.activity_id));
  // It is undone by now: failing to read it back must not say otherwise.
  const now = await entriesNow(scope, asked.filter((c) => undone.has(c.activity_id)), guestOfReply).catch((e) => {
    console.error("[mcp] undo_changes: not read back", e);
    return null;
  });
  return {
    undone: [...undone].map((id) => ({ ...view(id), ...(now?.entries.has(id) ? { now: now.entries.get(id) } : {}) })),
    ...now?.partners,
    left_as_is: data.filter((r) => r.reason).map((r) => ({ ...view(r.activity_id), why: NOT_UNDONE[r.reason!] ?? r.reason })),
  };
}
