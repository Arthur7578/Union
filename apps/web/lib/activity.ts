import type { ActivityActionKey, ActivityLogEntry, Autonomy } from "@union/shared";
import type { Dictionary } from "./i18n/dictionaries/en";

/**
 * The sentence after the actor's name in the activity feed (Plan › Today),
 * in the reader's language. Falls back to the text stored with the entry
 * when the key is unknown or its payload is missing a field.
 */
export function activityLine(entry: ActivityLogEntry, t: Dictionary): string {
  const payload =
    entry.action_data &&
    typeof entry.action_data === "object" &&
    !Array.isArray(entry.action_data)
      ? entry.action_data
      : {};
  const text = (key: string) => {
    const value = (payload as Record<string, unknown>)[key];
    return typeof value === "string" ? value : "";
  };
  const autonomyLabel: Record<Autonomy, string> = {
    ask: t.plan.autonomyAsk,
    suggest: t.plan.autonomySuggest,
    auto: t.plan.autonomyAuto,
  };

  switch (entry.action_key as ActivityActionKey) {
    case "guest_added": {
      const name = text("guest_name");
      return name ? t.plan.activityGuestAdded(name) : entry.action_text;
    }
    case "guest_removed": {
      const name = text("guest_name");
      return name ? t.plan.activityGuestRemoved(name) : entry.action_text;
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
      const words = t.plan.assistantKinds[text("kind") as keyof typeof t.plan.assistantKinds];
      const via = text("via");
      if (!words || !text("name") || !via) return entry.action_text;
      const line = {
        assistant_added: t.plan.activityAssistantAdded,
        assistant_changed: t.plan.activityAssistantChanged,
        assistant_removed: t.plan.activityAssistantRemoved,
      }[entry.action_key as "assistant_added" | "assistant_changed" | "assistant_removed"];
      return line(words, text("name"), via);
    }
    case "assistant_undone": {
      const words = t.plan.assistantKinds[text("kind") as keyof typeof t.plan.assistantKinds];
      const what = t.plan.undone[text("action") as keyof typeof t.plan.undone];
      if (!words || !what || !text("name") || !text("via")) return entry.action_text;
      return what(words, text("name"), text("via"));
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
