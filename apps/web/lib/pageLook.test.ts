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
  blockHasSwitch,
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
    expect(isGuestPageTemplate("provence")).toBe(true);
    expect(isBespokeTemplate("provence")).toBe(true);
    expect(GUEST_PAGE_TEMPLATES.some(isBespokeTemplate)).toBe(false);
    expect(hiddenBlocks("provence")).toEqual(["word", "travel"]);
    expect(PAGE_BLOCKS.filter((b) => blockDrawing("provence", b) === "partly")).toEqual(["card", "weekend", "venue", "dress", "details"]);
    expect(blockDrawing("provence", "faq")).toBe("whole");
    // It opens in the car, not on the envelope the whole card comes in.
    expect(opensOnInvitationCard("provence")).toBe(false);
    expect(lookDrawsMoments("provence")).toBe(false);
    // It has words of its own for what is not written: nothing is missing.
    expect(pageProgress("provence", all, () => false)).toEqual({ ready: [], toWrite: [] });
    // Its scenes follow one another: only the questions can be turned off.
    expect(PAGE_BLOCKS.filter((b) => blockHasSwitch("provence", b))).toEqual(["faq"]);
    expect(followingBlock("provence", { ...all, weekend: false }, "card")).toBe("weekend");
    expect(followingBlock("provence", all, "details")).toBe("faq");
    expect(followingBlock("provence", { ...all, faq: false }, "details")).toBeNull();
  });

  it("the looks offered to everyone draw a part whole or not at all", () => {
    for (const look of GUEST_PAGE_TEMPLATES) {
      // The card and the details have no switch; what a look hides needs none.
      expect(blockHasSwitch(look, "card")).toBe(false);
      for (const b of ["weekend", "venue", "dress", "faq"] as const) expect(blockHasSwitch(look, b), `${look} ${b}`).toBe(true);
      for (const b of hiddenBlocks(look)) expect(blockHasSwitch(look, b), `${look} ${b}`).toBe(false);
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
