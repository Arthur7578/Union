import { describe, expect, it } from "vitest";
import { P } from "@/lib/theme";
import { luminance, paletteColumns, STROKE_H, STROKE_W, swatchLines, swatchPaint, swatchShape } from "@/lib/brushSwatch";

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
  it("models a near-white colour through its relief, the strongest", () => {
    const olive = swatchPaint(P.olive);
    const sage = swatchPaint(P.sage);
    const ivory = swatchPaint(P.ivory);
    expect(olive.dark).toBe(true);
    expect(ivory.pale).toBe(true);
    expect(sage.pale || sage.dark).toBe(false);
    expect(ivory.relief).toBeGreaterThan(sage.relief);
    expect(sage.relief).toBeGreaterThan(olive.relief);
  });
  it("paints a colour it cannot read as a mid tone", () => {
    expect(swatchPaint("rebeccapurple")).toEqual(swatchPaint("#777777"));
  });
});

const coords = (d: string) => {
  const nums = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  return { xs: nums.filter((_, i) => i % 2 === 0), ys: nums.filter((_, i) => i % 2 === 1) };
};

describe("swatchShape", () => {
  it("is the same for a seed, and no two seeds share an outline or a stroke layout", () => {
    expect(swatchShape(1)).toEqual(swatchShape(1));
    const shapes = [1, 2, 3, 4, 5, 6].map(swatchShape);
    expect(new Set(shapes.map((s) => s.outline)).size).toBe(6);
    expect(new Set(shapes.map((s) => JSON.stringify(s.passes))).size).toBe(6);
  });
  it("keeps the outline closed and near the 140 × 235 board", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { outline } = swatchShape(seed);
      expect(outline).toMatch(/^M[\d. -]+(L[\d. -]+)+Z$/);
      const { xs, ys } = coords(outline);
      expect(Math.min(...xs)).toBeGreaterThan(-14);
      expect(Math.max(...xs)).toBeLessThan(STROKE_W + 14);
      expect(Math.min(...ys)).toBeGreaterThan(-14);
      expect(Math.max(...ys)).toBeLessThan(STROKE_H + 14);
    }
  });
  it("lays 3–5 passes, the extra ones 40–60 % of the width at a slight angle", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { passes } = swatchShape(seed);
      expect(passes.length).toBeGreaterThanOrEqual(3);
      expect(passes.length).toBeLessThanOrEqual(5);
      for (const p of passes.slice(1)) {
        expect(p.w / STROKE_W).toBeGreaterThanOrEqual(0.4);
        expect(p.w / STROKE_W).toBeLessThanOrEqual(0.6);
        expect(Math.abs(p.angle)).toBeGreaterThanOrEqual(2);
        expect(Math.abs(p.angle)).toBeLessThanOrEqual(9);
      }
      for (const p of passes) {
        expect(p.dryTop + p.dryBottom).toBeLessThan(0.5);
      }
    }
  });
  it("leaves 2–5 specks of paper, one stray hair and a faint tilt", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = swatchShape(seed);
      const specks = s.specks.split("M").length - 1;
      expect(specks).toBeGreaterThanOrEqual(2);
      expect(specks).toBeLessThanOrEqual(5);
      expect(s.hair).toMatch(/^M[\d. -]+Q[\d. -]+$/);
      expect(Math.abs(s.tilt)).toBeLessThanOrEqual(1.6);
    }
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
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(paletteColumns)).toEqual([1, 1, 2, 3, 2, 3, 3, 3]);
  });
});
