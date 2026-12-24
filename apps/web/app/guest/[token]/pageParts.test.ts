import { describe, expect, it } from "vitest";
import { EMPTY_GUEST_PAGE } from "@union/shared";
import type { DBInvitation } from "./page";
import { shownParts } from "./pageParts";

const invitation = (template?: string): DBInvitation =>
  ({
    wedding: { venue_name: null, address: null, address_visibility: "hidden", guest_modules: null },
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

  it("counts them for a look being tried, over the couple's choice", () => {
    expect(shownParts(invitation("classic"), "medallion")).toContain("dress");
  });
});
