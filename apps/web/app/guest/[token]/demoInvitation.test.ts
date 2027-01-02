import { describe, expect, it } from "vitest";
import { GUEST_MODULE_KEYS, GUEST_PAGE_TEMPLATES } from "@union/shared";
import { demoDay, demoInvitation } from "./demoInvitation";
import { shownParts } from "./pageParts";

describe("the fictional couple behind the demo and the example of each look", () => {
  it.each(GUEST_PAGE_TEMPLATES)("fills every part of the page in the %s look", (look) => {
    const invitation = demoInvitation(look);
    expect(shownParts(invitation, look)).toEqual(GUEST_MODULE_KEYS);
    const { page, moments, faq, stays } = invitation.guest_page!;
    // Only what the design replaces with its own artwork, or the couple's
    // prices, may be missing: an empty field would hide part of the look.
    const empty = Object.entries(page!).filter(([, v]) => v === null || (Array.isArray(v) && !v.length)).map(([k]) => k);
    expect(empty).toEqual(look === "carton" ? [] : ["shuttle"]);
    for (const key of ["welcome", "travel_train", "travel_plane", "travel_car", "dress_code", "dress_text", "dress_note", "dress_more", "venue_intro", "stays_intro"] as const) {
      expect(page![key], key).toMatchObject({ en: expect.stringMatching(/./), fr: expect.stringMatching(/./) });
    }
    expect(moments.length && faq.length && stays.length).toBeTruthy();
  });

  it("marries on a Saturday that is always ahead, and so does its programme", () => {
    expect(demoDay(new Date("2026-01-01T00:00:00Z"))).toBe("2026-09-19");
    expect(demoDay(new Date("2026-07-20T00:00:00Z"))).toBe("2026-09-19");
    // Less than two months away: the next year's.
    expect(demoDay(new Date("2026-07-22T00:00:00Z"))).toBe("2027-09-18");
    expect(demoDay(new Date("2026-12-26T00:00:00Z"))).toBe("2027-09-18");
    const { wedding, guest_page } = demoInvitation("classic", "Claire", new Date("2026-12-26T00:00:00Z"));
    expect([wedding.first_day, wedding.last_day, ...guest_page!.moments.map((m) => m.day)]).toEqual(Array(5).fill("2027-09-18"));
  });

  it("in Provence, marries on the day painted under the dial, while it is ahead", () => {
    const dates = (today: string) => {
      const { wedding, guest_page } = demoInvitation("provence", "Claire", new Date(today));
      const ceremony = guest_page!.moments.find((m) => m.icon === "rings")!;
      return [wedding.first_day, wedding.last_day, ceremony.day, ceremony.starts_at];
    };
    expect(dates("2027-01-02T12:00:00Z")).toEqual(["2027-06-11", "2027-06-13", "2027-06-12", "17:00"]);
    expect(dates("2027-06-13T12:00:00Z")).toEqual(["2027-09-18", "2027-09-18", "2027-09-18", "16:30"]);
  });

  it("greets the guest it is given", () => {
    expect(demoInvitation("carton", "Sam").guest.first_name).toBe("Sam");
  });
});
