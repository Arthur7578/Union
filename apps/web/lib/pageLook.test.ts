import { describe, expect, it } from "vitest";
import {
  GUEST_PAGE_TEMPLATES,
  PAGE_BLOCKS,
  blockDrawing,
  blockModule,
  followingBlock,
  hiddenBlocks,
  isBespokeTemplate,
  isGuestPageTemplate,
  isPageBlock,
  lookDrawsMoments,
  lookHasSwitches,
  looksShowing,
  pageProgress,
  resolveGuestModules,
} from "@union/shared";
import { opensOnInvitationCard } from "./guestLook";

const all = resolveGuestModules({});

describe("what each look shows", () => {
  it("says which parts each look hides", () => {
    expect(hiddenBlocks("classic")).toEqual(["details"]);
    expect(hiddenBlocks("medallion")).toEqual(["card", "word", "travel"]);
    expect(hiddenBlocks("carton")).toEqual(["card", "travel"]);
    expect(GUEST_PAGE_TEMPLATES.filter(lookDrawsMoments)).toEqual(["medallion", "carton"]);
  });

  it("a page made for one wedding is known, never offered, and draws only some of what the couple writes", () => {
    expect(isGuestPageTemplate("voyage")).toBe(true);
    expect(isBespokeTemplate("voyage")).toBe(true);
    expect(GUEST_PAGE_TEMPLATES.some(isBespokeTemplate)).toBe(false);
    expect(hiddenBlocks("voyage")).toEqual(["word", "travel", "faq"]);
    expect(PAGE_BLOCKS.filter((b) => blockDrawing("voyage", b) === "partly")).toEqual(["card", "weekend", "venue", "dress", "details"]);
    expect(blockDrawing("voyage", "faq")).toBe("hidden");
    // It opens in the car, not on the envelope the whole card comes in.
    expect(opensOnInvitationCard("voyage")).toBe(false);
    expect(lookDrawsMoments("voyage")).toBe(false);
    // It has words of its own for what is not written: nothing is missing.
    expect(pageProgress("voyage", all, () => false)).toEqual({ ready: [], toWrite: [] });
    // Its scenes follow one another: none can be turned off.
    expect(lookHasSwitches("voyage")).toBe(false);
    expect(followingBlock("voyage", { ...all, weekend: false }, "card")).toBe("weekend");
    expect(followingBlock("voyage", all, "details")).toBeNull();
  });

  it("the looks offered to everyone draw a part whole or not at all", () => {
    for (const look of GUEST_PAGE_TEMPLATES) {
      expect(lookHasSwitches(look)).toBe(true);
      for (const block of PAGE_BLOCKS) expect(blockDrawing(look, block), `${look} ${block}`).not.toBe("partly");
    }
    expect(GUEST_PAGE_TEMPLATES.filter(opensOnInvitationCard)).toEqual(["classic"]);
  });

  it("every part comes back with at least one look, so nothing hidden is lost", () => {
    for (const block of PAGE_BLOCKS) expect(looksShowing(block).length, block).toBeGreaterThan(0);
    expect(looksShowing("word")).toEqual(["classic", "carton"]);
  });

  it("knows a part from an address, and its switch", () => {
    expect(isPageBlock("dress")).toBe(true);
    expect(isPageBlock("nope")).toBe(false);
    expect(isPageBlock(null)).toBe(false);
    expect(blockModule("card")).toBeNull();
    expect(blockModule("dress")).toBe("dress");
  });
});

describe("where the couple stands", () => {
  const nothing = () => false;

  it("only asks for the parts this look shows", () => {
    expect(pageProgress("classic", all, nothing).toWrite).toEqual(["word", "weekend", "venue", "dress", "faq"]);
    expect(pageProgress("medallion", all, nothing).toWrite).toEqual(["weekend", "venue", "dress", "faq"]);
  });

  it("leaves out what is off, and counts what is written", () => {
    const { ready, toWrite } = pageProgress("carton", { ...all, faq: false }, (b) => b === "venue");
    expect(ready).toEqual(["venue"]);
    expect(toWrite).toEqual(["word", "weekend", "dress"]);
  });

  it("leads from one part to the next guests will see", () => {
    expect(followingBlock("classic", all, "card")).toBe("word");
    expect(followingBlock("classic", all, "dress")).toBe("faq");
    expect(followingBlock("medallion", all, "dress")).toBe("details");
    // Carpooling has nothing to write, and a part that is off is skipped.
    expect(followingBlock("classic", { ...all, travel: true, dress: false }, "venue")).toBe("faq");
    expect(followingBlock("carton", all, "faq")).toBeNull();
  });
});
