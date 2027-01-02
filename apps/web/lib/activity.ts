import type { ActivityActionKey, ActivityLogEntry, Autonomy } from "@union/shared";
import { bedKind } from "@union/shared";
import type { Dictionary } from "./i18n/dictionaries/en";

type Payload = Record<string, unknown>;
const payloadOf = (entry: ActivityLogEntry): Payload =>
  entry.action_data && typeof entry.action_data === "object" && !Array.isArray(entry.action_data) ? entry.action_data : {};
const object = (value: unknown): Payload | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Payload) : null);
const word = (words: Record<string, string>, key: unknown) => (typeof key === "string" && Object.hasOwn(words, key) ? words[key] : null);

/** Where someone slept, as kept with the change: "Inn, Blue, Single bed 2". */
function lodging(value: unknown, t: Dictionary): string | null {
  const at = object(value);
  if (!at) return null;
  if (at.own) return t.plan.sleepsOwn;
  if (typeof at.place !== "string") return t.plan.sleepsNowhere;
  const bed = typeof at.bed === "string" ? t.stays.rooms.bed(bedKind(at.bed), typeof at.bed_number === "number" ? at.bed_number : null) : null;
  return [at.place, at.room, bed].filter((x) => typeof x === "string").join(", ");
}

const LODGING = ["room_block_id", "stay_room_id", "stay_bed_id", "own_lodging"];

/** What a change was about: from where to where, and which fields. Empty for a
 *  line written before this was kept. */
function changeDetail(data: Payload, back: boolean, t: Dictionary): string {
  const arrow = (from: string | null, to: string | null) => (from && to ? [t.plan.fromTo(...(back ? ([to, from] as const) : ([from, to] as const)))] : []);
  const fields = (Array.isArray(data.fields) ? data.fields : []).filter((f) => !LODGING.includes(f) && !(f === "status" && data.kind === "reply"));
  return [
    ...arrow(lodging(data.from, t), lodging(data.to, t)),
    ...arrow(word(t.plan.replyWords, data.reply_from), word(t.plan.replyWords, data.reply_to)),
    ...new Set(fields.flatMap((f) => word(t.plan.assistantFields, f) ?? [])),
  ].join(", ");
}

/** The destination these lines share, when they all moved people to one place. */
export function sharedDestination(entries: readonly ActivityLogEntry[], t: Dictionary): string | null {
  const to = new Set(entries.map((e) => lodging(payloadOf(e).to, t)));
  return to.size === 1 ? [...to][0] : null;
}

/**
 * The sentence after the actor's name in the activity feed (Plan › Today),
 * in the reader's language. Falls back to the text stored with the entry
 * when the key is unknown or its payload is missing a field.
 */
export function activityLine(entry: ActivityLogEntry, t: Dictionary): string {
  const payload = payloadOf(entry);
  const text = (key: string) => {
    const value = payload[key];
    return typeof value === "string" ? value : "";
  };
  const autonomyLabel: Record<Autonomy, string> = {
    ask: t.plan.autonomyAsk,
    suggest: t.plan.autonomySuggest,
    auto: t.plan.autonomyAuto,
  };

  // A guest who was only moved: it is about their bed, not the rest of them.
  const fields = Array.isArray(payload.fields) ? payload.fields : [];
  const kind = text("kind") === "guest" && object(payload.to) && fields.every((f) => LODGING.includes(f)) ? "couple_stay" : text("kind");
  const kindWords = t.plan.assistantKinds[kind as keyof typeof t.plan.assistantKinds];
  const withDetail = (line: string, back = false) => {
    const detail = changeDetail(payload, back, t);
    return detail ? t.plan.activityDetail(line, detail) : line;
  };

  switch (entry.action_key as ActivityActionKey) {
    case "guest_added": {
      const name = text("guest_name");
      return name ? t.plan.activityGuestAdded(name) : entry.action_text;
    }
    case "rsvp_attending":
      return t.plan.activityRsvpAttending;
    case "rsvp_maybe":
      return t.plan.activityRsvpMaybe;
    case "rsvp_declined":
      return t.plan.activityRsvpDeclined;
    case "collaborator_invited": {
      const email = text("email");
      return email ? t.plan.activityCollaboratorInvited(email) : entry.action_text;
    }
    case "collaborator_joined":
      return t.plan.activityCollaboratorJoined;
    case "autonomy_changed": {
      const label = autonomyLabel[text("level") as Autonomy];
      return label ? t.plan.activityAutonomyChanged(label) : entry.action_text;
    }
    case "assistant_added":
    case "assistant_changed":
    case "assistant_removed": {
      const words = kindWords;
      const via = text("via");
      if (!words || !text("name") || !via) return entry.action_text;
      const line = {
        assistant_added: t.plan.activityAssistantAdded,
        assistant_changed: t.plan.activityAssistantChanged,
        assistant_removed: t.plan.activityAssistantRemoved,
      }[entry.action_key as "assistant_added" | "assistant_changed" | "assistant_removed"];
      return withDetail(line(words, text("name"), via));
    }
    case "assistant_undone": {
      const words = kindWords;
      const what = t.plan.undone[text("action") as keyof typeof t.plan.undone];
      if (!words || !what || !text("name") || !text("via")) return entry.action_text;
      return withDetail(what(words, text("name"), text("via")), true);
    }
    default:
      return entry.action_text;
  }
}

/** Why something was not undone, and how much was when several were asked. */
export function undoRefused(reasons: readonly string[], asked: number, t: Dictionary): string {
  const why = [...new Set(reasons.map((r) => t.plan.undoRefused[r as keyof typeof t.plan.undoRefused] ?? t.plan.undoRefused.changed_since))].join(" ");
  return asked > 1 ? `${t.plan.undoPartly(asked - reasons.length, asked)} ${why}` : why;
}
