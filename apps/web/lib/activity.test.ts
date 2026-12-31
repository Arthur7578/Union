import { describe, expect, it } from "vitest";
import type { ActivityLogEntry } from "@union/shared";
import { getDictionary } from "./i18n";
import { activityLine, sharedDestination, undoRefused } from "./activity";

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
    expect(activityLine(entry("assistant_changed", { ...data, kind: "guest", name: "Léa" }), fr)).toBe("a modifié l'invité·e «\u00a0Léa\u00a0» avec Claude");
    expect(activityLine(entry("assistant_removed", data), fr)).toBe("a supprimé la tâche «\u00a0Call the band\u00a0» avec Claude");
    expect(activityLine(entry("assistant_changed", { ...data, kind: "unknown" }), en)).toBe("stored text");
    expect(activityLine(entry("assistant_added", { kind: "task", via: "Claude" }), en)).toBe("stored text");
  });

  it("says where someone slept before and sleeps now, and the other way round once undone", () => {
    const moved = { kind: "guest", name: "Anne", via: "Claude", fields: ["own_lodging", "room_block_id"], from: { own: true }, to: { place: "Auberge" } };
    expect(activityLine(entry("assistant_changed", moved), fr)).toBe("a modifié le couchage de «\u00a0Anne\u00a0» avec Claude\u00a0: par ses propres moyens → Auberge");
    expect(activityLine(entry("assistant_undone", { ...moved, action: "changed" }), en)).toBe("undid a change made with Claude: the bed of “Anne”: Auberge → their own bed");
    const bed = { ...moved, kind: "couple_stay", from: {}, to: { place: "Maison", room: "Bleue", bed: "single", bed_number: 2 } };
    expect(activityLine(entry("assistant_changed", bed), fr)).toContain("à loger → Maison, Bleue, Lit simple 2");
  });

  it("says a reply before and after, and which fields changed, each once", () => {
    const data = { kind: "reply", name: "Tom", via: "Claude", fields: ["status", "dietary_notes", "responded_at"], reply_from: "pending", reply_to: "attending" };
    expect(activityLine(entry("assistant_changed", data), en)).toBe("changed the reply of “Tom” with Claude: no reply → coming, diet");
    expect(activityLine(entry("assistant_changed", { kind: "guest", name: "Tom", via: "Claude", fields: ["notes", "phone", "email_source"] }), en)).toBe("changed the guest “Tom” with Claude: note, phone");
    expect(activityLine(entry("assistant_changed", { kind: "offer", name: "Fleurs", via: "Claude", fields: ["price_excl_tax", "tax_rate", "unit_price"] }), en)).toMatch(/: price$/);
    // Moved and corrected at once: still about the guest.
    expect(activityLine(entry("assistant_changed", { kind: "guest", name: "Tom", via: "Claude", fields: ["notes", "room_block_id"], from: {}, to: { place: "Inn" } }), en)).toBe("changed the guest “Tom” with Claude: no bed yet → Inn, note");
    expect(activityLine(entry("assistant_changed", { kind: "task", name: "Band", via: "Claude", fields: ["constructor", "unknown"] }), en)).toBe("changed the task “Band” with Claude");
  });

  it("names where a whole call moved people, only when it is one place", () => {
    const to = (place: string) => entry("assistant_changed", { kind: "guest", name: "x", via: "Claude", from: {}, to: { place } });
    expect(sharedDestination([to("Inn"), to("Inn")], en)).toBe("Inn");
    expect(sharedDestination([to("Inn"), to("Barn")], en)).toBeNull();
    expect(sharedDestination([entry("assistant_added", { kind: "task" })], en)).toBeNull();
    expect(fr.plan.undoAll(5, "Auberge")).toBe("Annuler les 5 déplacements «\u00a0Auberge\u00a0»");
    expect(en.plan.undoAll(5, null)).toBe("Undo the 5 changes made together");
  });

  it("says what was undone", () => {
    const data = { kind: "task", name: "Call the band", via: "Claude", action: "removed" };
    expect(activityLine(entry("assistant_undone", data), en)).toBe("undid a removal made with Claude: the task “Call the band”");
    expect(activityLine(entry("assistant_undone", { ...data, action: "added", kind: "offer", name: "Fleurs" }), fr)).toBe("a annulé un ajout fait avec Claude : l'offre «\u00a0Fleurs\u00a0»");
    expect(activityLine(entry("assistant_changed", { ...data, kind: "vendor", name: "Fleurs & Co" }), fr)).toBe("a modifié le prestataire «\u00a0Fleurs & Co\u00a0» avec Claude");
    const bed = { ...data, kind: "couple_stay", name: "Arthur" };
    expect(activityLine(entry("assistant_changed", bed), fr)).toBe("a modifié le couchage de «\u00a0Arthur\u00a0» avec Claude");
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
