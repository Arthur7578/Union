import { describe, expect, it } from "vitest";
import { weddingToIcs } from "@union/shared";
import type { DBInvitation } from "@/app/guest/[token]/page";
import { demoInvitation } from "@/app/guest/[token]/demoInvitation";
import { weddingEvent } from "./weddingEvent";

const demo = (wedding: Partial<DBInvitation["wedding"]> = {}): DBInvitation => {
  const d = demoInvitation("classic", "Camille", new Date("2026-01-01T00:00:00Z"));
  return { ...d, wedding: { ...d.wedding, ...wedding } };
};

describe("weddingEvent", () => {
  it("holds what the guest's page shows, in the asked language", () => {
    const fr = weddingEvent(demo(), "fr");
    expect(fr?.title).toBe("Mariage de Margot & Arthur");
    expect(fr?.description).toContain("16h30 · La cérémonie");
    expect(fr?.location).toContain("Aix-en-Provence");
    expect(weddingEvent(demo(), "en")?.title).toBe("Margot & Arthur: the wedding");
  });

  it("leaves out a programme the couple hides and an address not given yet", () => {
    const event = weddingEvent(demo({ guest_modules: { weekend: false }, address: null, venue_name: null }), "fr");
    expect(event).toMatchObject({ description: null, location: null });
  });

  it("says the part of the day, and takes the whole day rather than ending before the evening", () => {
    const d = demo();
    const evening = { id: "e", day: "2026-09-19", starts_at: null, day_part: "evening" as const, title: { fr: "La fête" }, place: null, note: null };
    const event = weddingEvent({ ...d, guest_page: { ...d.guest_page!, moments: [...d.guest_page!.moments, evening] } }, "fr")!;
    expect(event.description).toContain("16h30 · La cérémonie");
    expect(event.description).toContain("Soir · La fête");
    const ics = weddingToIcs(event, new Date("2026-01-01T00:00:00Z"));
    expect(ics).toContain("DTSTART;VALUE=DATE:20260919");
    expect(ics).toContain("DTEND;VALUE=DATE:20260920");
  });

  it("doesn't exist without a date", () => {
    expect(weddingEvent(demo({ first_day: null }), "fr")).toBeNull();
  });
});
