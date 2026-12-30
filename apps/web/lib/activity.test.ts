import { describe, expect, it } from "vitest";
import type { ActivityLogEntry } from "@union/shared";
import { getDictionary } from "./i18n";
import { activityLine, undoRefused } from "./activity";

const en = getDictionary("en");
const fr = getDictionary("fr");

function entry(action_key: string, action_data: unknown = {}): ActivityLogEntry {
  return {
    id: "a-1",
    wedding_id: "w-1",
    action_key,
    action_data,
    action_text: "stored text",
    actor_kind: "person",
    actor_label: "Maya",
    created_at: "2026-01-01T00:00:00Z",
  } as unknown as ActivityLogEntry;
}

describe("activityLine", () => {
  it("names the guest that was added, in the reader's language", () => {
    expect(activityLine(entry("guest_added", { guest_name: "Léa" }), en)).toBe(
      en.plan.activityGuestAdded("Léa"),
    );
    expect(activityLine(entry("guest_added", { guest_name: "Léa" }), fr)).toBe(
      fr.plan.activityGuestAdded("Léa"),
    );
  });

  it("says what an assistant changed, and which one", () => {
    const data = { kind: "task", name: "Call the band", via: "Claude" };
    expect(activityLine(entry("assistant_added", data), en)).toBe("added the task “Call the band” with Claude");
    expect(activityLine(entry("assistant_changed", { ...data, kind: "guest", name: "Léa" }), fr)).toBe("a modifié l'invité·e « Léa » avec Claude");
    expect(activityLine(entry("assistant_removed", data), fr)).toBe("a supprimé la tâche « Call the band » avec Claude");
    expect(activityLine(entry("assistant_changed", { ...data, kind: "unknown" }), en)).toBe("stored text");
    expect(activityLine(entry("assistant_added", { kind: "task", via: "Claude" }), en)).toBe("stored text");
  });

  it("says what was undone", () => {
    const data = { kind: "task", name: "Call the band", via: "Claude", action: "removed" };
    expect(activityLine(entry("assistant_undone", data), en)).toBe("undid a removal made with Claude: the task “Call the band”");
    expect(activityLine(entry("assistant_undone", { ...data, action: "added", kind: "offer", name: "Fleurs" }), fr)).toBe("a annulé un ajout fait avec Claude : l'offre « Fleurs »");
    expect(activityLine(entry("assistant_changed", { ...data, kind: "vendor", name: "Fleurs & Co" }), fr)).toBe("a modifié le prestataire « Fleurs & Co » avec Claude");
    const bed = { ...data, kind: "couple_stay", name: "Arthur" };
    expect(activityLine(entry("assistant_changed", bed), fr)).toBe("a modifié le couchage de « Arthur » avec Claude");
    expect(activityLine(entry("assistant_changed", bed), en)).toBe("changed the bed of “Arthur” with Claude");
    expect(activityLine(entry("assistant_undone", { ...data, action: "x" }), en)).toBe("stored text");
  });

  it("says why something was not undone, once each, and how much was", () => {
    expect(undoRefused(["replied"], 1, en)).toBe(en.plan.undoRefused.replied);
    expect(undoRefused(["gone", "gone"], 5, en)).toBe(`3 of 5: the rest was not undone. ${en.plan.undoRefused.gone}`);
    expect(undoRefused(["new reason"], 1, fr)).toBe(fr.plan.undoRefused.changed_since);
  });

  it("words each RSVP answer and a co-organiser joining", () => {
    expect(activityLine(entry("rsvp_attending"), en)).toBe(en.plan.activityRsvpAttending);
    expect(activityLine(entry("rsvp_maybe"), en)).toBe(en.plan.activityRsvpMaybe);
    expect(activityLine(entry("rsvp_declined"), en)).toBe(en.plan.activityRsvpDeclined);
    expect(activityLine(entry("collaborator_joined"), en)).toBe(
      en.plan.activityCollaboratorJoined,
    );
  });

  it("names the invited address and the autonomy level", () => {
    expect(activityLine(entry("collaborator_invited", { email: "a@b.co" }), en)).toBe(
      en.plan.activityCollaboratorInvited("a@b.co"),
    );
    expect(activityLine(entry("autonomy_changed", { level: "auto" }), en)).toBe(
      en.plan.activityAutonomyChanged(en.plan.autonomyAuto),
    );
  });

  it("falls back to the stored text when the payload lacks the field or the key is unknown", () => {
    expect(activityLine(entry("guest_added", null), en)).toBe("stored text");
    expect(activityLine(entry("collaborator_invited", ["x"]), en)).toBe("stored text");
    expect(activityLine(entry("autonomy_changed", { level: "bogus" }), en)).toBe("stored text");
    expect(activityLine(entry("legacy"), en)).toBe("stored text");
  });
});
