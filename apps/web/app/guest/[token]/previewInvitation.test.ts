import { describe, expect, it } from "vitest";
import type { Form, GuestPageTemplate } from "@union/shared";
import { firstVisit } from "./previewInvitation";
import type { WeddingPageData } from "./weddingPage";

const form = (extra: Partial<Form>) =>
  ({ id: "f", kind: "custom", purpose: null, title: "Titre", published: true, opens_at: null, closes_at: null, questions: [], rsvp_copy: {}, guest_copy: null, per_person: false, ...extra }) as unknown as Form;

const primary = form({ id: "rsvp", kind: "rsvp", purpose: "primary", closes_at: "2027-05-01T00:00:00Z", questions: [{ id: "q", title: { fr: "Régime ?" } }] as unknown as Form["questions"] });

/** What the group link gives, with that look on file. */
const page = (template: GuestPageTemplate, shuttle: unknown = null) =>
  ({
    wedding: { partner_one: "Arthur", partner_two: "Margot", venue_name: null, address_visibility: "area" },
    rsvp_form: { id: "", title: { fr: "Venez !" }, questions: [], answers: null, companion_answers: null, published: true, opens_at: null, closes_at: null },
    guest_page: { page: { template, welcome: { fr: "Le mot" }, shuttle }, moments: [], faq: [], stays: [] },
  }) as unknown as WeddingPageData;

const visit = (over: Partial<Parameters<typeof firstVisit>[0]> = {}) =>
  firstVisit({
    page: page("classic"),
    forms: [primary],
    wedding: { allow_guests_add_partner: true, allow_guests_add_children: true, max_children_per_guest: 2 },
    look: "classic",
    shuttle: { fr: "Départ 15 h" },
    guestName: "Camille",
    ...over,
  });

describe("the couple's own page, as a first visit", () => {
  it("is a guest who has not replied, nor seen the faire-part, with no email on file (#77)", () => {
    const v = visit();
    expect(v.guest).toMatchObject({ first_name: "Camille", last_name: null, rsvp_status: "pending", welcome_seen_at: null });
    expect(v.companions).toEqual([]);
    expect(v.guest_email).toBeUndefined();
  });

  it("keeps what the couple wrote and what the server disclosed", () => {
    const v = visit();
    expect(v.guest_page?.page?.welcome).toEqual({ fr: "Le mot" });
    expect(v.wedding.venue_name).toBeNull();
  });

  it("asks the RSVP's own questions, under the couple's wording and dates, with no answer yet", () => {
    expect(visit().rsvp_form).toMatchObject({
      id: "rsvp",
      title: { fr: "Venez !" },
      closes_at: "2027-05-01T00:00:00Z",
      questions: [{ id: "q" }],
      answers: null,
      companion_answers: {},
    });
  });

  it("gives the later check-in its own wording", () => {
    const later = form({ id: "later", kind: "rsvp", purpose: "reconfirmation", rsvp_copy: { title: { fr: "Toujours là ?" } } });
    expect(visit({ forms: [primary, later] }).rsvp_reconfirmation).toMatchObject({ id: "later", title: { fr: "Toujours là ?" }, subtitle: null });
    expect(visit().rsvp_reconfirmation).toBeNull();
  });

  it("shows the couple's published forms, never a draft", () => {
    const forms = [primary, form({ id: "a", per_person: true }), form({ id: "b", published: false })];
    expect(visit({ forms }).custom_forms).toMatchObject([{ id: "a", per_person: true, answers: null }]);
    expect(visit({ forms }).custom_forms).toHaveLength(1);
  });

  it("follows the wedding's plus-one and children settings", () => {
    expect(visit().permissions).toEqual({ can_add_partner: true, can_add_kids: true, kids_remaining: 2 });
    const none = { allow_guests_add_partner: false, allow_guests_add_children: false, max_children_per_guest: 2 };
    expect(visit({ wedding: none }).permissions).toEqual({ can_add_partner: false, can_add_kids: false, kids_remaining: 0 });
    // No limit set: as many as they need.
    const free = { allow_guests_add_partner: true, allow_guests_add_children: true, max_children_per_guest: null };
    expect(visit({ wedding: free }).permissions.kids_remaining).toBeNull();
  });

  it("gives the shuttle by the look being drawn, not the one on file", () => {
    const shuttleIn = (onFile: GuestPageTemplate, look: GuestPageTemplate) =>
      visit({ page: page(onFile, onFile === "carton" ? { fr: "Départ 15 h" } : null), look }).guest_page?.page?.shuttle;
    expect(shuttleIn("classic", "carton")).toEqual({ fr: "Départ 15 h" });
    expect(shuttleIn("carton", "carton")).toEqual({ fr: "Départ 15 h" });
    // Elsewhere it waits for a yes, even when the look on file gives it at once.
    expect(shuttleIn("carton", "classic")).toBeNull();
    expect(shuttleIn("carton", "medallion")).toBeNull();
    expect(shuttleIn("classic", "classic")).toBeNull();
  });
});
