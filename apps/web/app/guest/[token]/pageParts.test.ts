import { describe, expect, it } from "vitest";
import { EMPTY_GUEST_PAGE } from "@union/shared";
import type { DBInvitation } from "./page";
import { shownParts } from "./pageParts";

const invitation = (template?: string, guest_modules: Record<string, boolean> | null = null): DBInvitation =>
  ({
    wedding: { venue_name: null, address: null, address_visibility: "hidden", guest_modules },
    guest_page: {
      ...EMPTY_GUEST_PAGE,
      page: { ...(EMPTY_GUEST_PAGE.page ?? {}), template, dress_looks: [{ title: { en: "For her" }, text: null }] },
    },
  }) as unknown as DBInvitation;

describe("shownParts", () => {
  it("shows the looks only on the look that draws them", () => {
    expect(shownParts(invitation("classic"))).not.toContain("dress");
    expect(shownParts(invitation("medallion"))).toContain("dress");
    expect(shownParts(invitation("carton"))).toContain("dress");
  });

  it("keeps the carpool board for known guests", () => {
    const withBoard = invitation("classic", { travel: true });
    expect(shownParts(withBoard)).toContain("travel");
    expect(shownParts(withBoard, undefined, "visitor")).not.toContain("travel");
    expect(shownParts(invitation("medallion"), undefined, "visitor")).toContain("dress");
  });

  it("counts them for a look being tried, over the couple's choice", () => {
    expect(shownParts(invitation("classic"), "medallion")).toContain("dress");
  });
});
