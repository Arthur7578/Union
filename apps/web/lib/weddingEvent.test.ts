import { describe, expect, it } from "vitest";
import type { DBInvitation } from "@/app/guest/[token]/page";
import { demoInvitation } from "@/app/guest/[token]/demoInvitation";
import { weddingEvent } from "./weddingEvent";

const demo = (wedding: Partial<DBInvitation["wedding"]> = {}): DBInvitation => {
  const d = demoInvitation();
  return { ...d, wedding: { ...d.wedding, ...wedding } };
};

describe("weddingEvent", () => {
  it("holds what the guest's page shows, in the asked language", () => {
    const fr = weddingEvent(demo(), "fr");
    expect(fr?.title).toBe("Mariage de Maya & Daniel");
    expect(fr?.description).toContain("16h30 · La cérémonie");
    expect(fr?.location).toContain("Hood River");
    expect(weddingEvent(demo(), "en")?.title).toBe("Maya & Daniel: the wedding");
  });

  it("leaves out a programme the couple hides and an address not given yet", () => {
    const event = weddingEvent(demo({ guest_modules: { weekend: false }, address: null, venue_name: null }), "fr");
    expect(event).toMatchObject({ description: null, location: null });
  });

  it("doesn't exist without a date", () => {
    expect(weddingEvent(demo({ first_day: null }), "fr")).toBeNull();
  });
});
