import { describe, expect, it } from "vitest";
import { P } from "@/lib/theme";
import { luminance, paletteColumns, strokePath, swatchLines, swatchPaint } from "@/lib/brushSwatch";

describe("luminance", () => {
  it("reads 3- and 6-digit hex, with or without #", () => {
    expect(luminance("#000")).toBe(0);
    expect(luminance("FFFFFF")).toBeCloseTo(1, 5);
    expect(luminance("#58632F")).toBeCloseTo(0.112, 3);
  });
  it("gives null for what is not a hex colour", () => {
    expect(luminance("sage")).toBeNull();
    expect(luminance("#12345")).toBeNull();
  });
});

describe("swatchPaint", () => {
  it("lays dark pigment thick and pale colours thin, as on the board", () => {
    const olive = swatchPaint(P.olive);
    const sage = swatchPaint(P.sage);
    const ivory = swatchPaint(P.ivory);
    expect(olive.opacity).toBeGreaterThan(0.95);
    expect(olive.dark).toBe(true);
    expect(sage.opacity).toBeLessThan(olive.opacity);
    expect(ivory.opacity).toBeLessThan(sage.opacity);
    expect(ivory.pale).toBe(true);
    expect(sage.pale || sage.dark).toBe(false);
  });
  it("paints a colour it cannot read as a mid tone", () => {
    expect(swatchPaint("rebeccapurple")).toEqual({ opacity: 0.9, pale: false, dark: false });
  });
});

describe("strokePath", () => {
  it("is the same for a seed, and differs between seeds", () => {
    expect(strokePath(1)).toBe(strokePath(1));
    expect(strokePath(1)).not.toBe(strokePath(2));
  });
  it("is a closed path that stays near the 140 × 235 board", () => {
    const d = strokePath(3);
    expect(d).toMatch(/^M[\d. -]+Q.*Z$/);
    const nums = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    const xs = nums.filter((_, i) => i % 2 === 0);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeGreaterThan(-5);
    expect(Math.max(...xs)).toBeLessThan(145);
    expect(Math.min(...ys)).toBeGreaterThan(-5);
    expect(Math.max(...ys)).toBeLessThan(240);
  });
});

describe("swatchLines", () => {
  it("sets a two-word name on two lines, others whole", () => {
    expect(swatchLines("Dusty blue")).toEqual(["Dusty", "blue"]);
    expect(swatchLines(" Lavender   grey ")).toEqual(["Lavender", "grey"]);
    expect(swatchLines("Sage")).toEqual(["Sage"]);
    expect(swatchLines("Vert d'eau pâle")).toEqual(["Vert d'eau pâle"]);
    expect(swatchLines("  ")).toEqual([]);
  });
});

describe("paletteColumns", () => {
  it("keeps rows of three at most, four in two pairs", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(paletteColumns)).toEqual([1, 1, 2, 3, 2, 3, 3]);
  });
});
