import { describe, expect, it } from "vitest";
import {
  GUEST_PAGE_TEMPLATES,
  PAGE_BLOCKS,
  blockModule,
  followingBlock,
  hiddenBlocks,
  isBespokeTemplate,
  isGuestPageTemplate,
  isPageBlock,
  lookDrawsMoments,
  looksShowing,
  pageProgress,
  resolveGuestModules,
} from "@union/shared";

const all = resolveGuestModules({});

describe("what each look shows", () => {
  it("says which parts each look hides", () => {
    expect(hiddenBlocks("classic")).toEqual(["details"]);
    expect(hiddenBlocks("medallion")).toEqual(["card", "word", "travel"]);
    expect(hiddenBlocks("carton")).toEqual(["card", "travel"]);
    expect(GUEST_PAGE_TEMPLATES.filter(lookDrawsMoments)).toEqual(["medallion", "carton"]);
  });

  it("a page made for one wedding is known, never offered, and draws none of the couple's parts", () => {
    expect(isGuestPageTemplate("voyage")).toBe(true);
    expect(isBespokeTemplate("voyage")).toBe(true);
    expect(GUEST_PAGE_TEMPLATES.some(isBespokeTemplate)).toBe(false);
    expect(hiddenBlocks("voyage")).toEqual([...PAGE_BLOCKS]);
    expect(lookDrawsMoments("voyage")).toBe(false);
    expect(pageProgress("voyage", all, () => false)).toEqual({ ready: [], toWrite: [] });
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
