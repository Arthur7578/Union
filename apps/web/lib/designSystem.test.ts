import { describe, expect, it } from "vitest";
import { DS, T } from "@/lib/theme";

/** WCAG relative luminance contrast between two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Design system v2's promise (DESIGN.md, CLAUDE.md): the text roles pass
// WCAG AA wherever they sit. Changing a colour must keep this true.
describe("design system v2 text roles", () => {
  const grounds = { canvas: DS.canvas, surface: DS.surface };
  const textRoles: Array<[string, string, string]> = [
    ["ink", DS.ink, DS.track],
    ["ink2", DS.ink2, DS.track],
    ["muted", DS.muted, DS.accentSoft],
    ["accentStrong", DS.accentStrong, DS.accentSoft],
    ["comingStrong", DS.comingStrong, DS.comingSoft],
    ["maybe", DS.maybe, DS.maybeSoft],
    ["waitingStrong", DS.waitingStrong, DS.waitingSoft],
  ];
  for (const [name, color, tint] of textRoles) {
    it(`${name} passes 4.5:1 on the canvas, cards and its tint`, () => {
      for (const ground of Object.values(grounds)) expect(contrast(color, ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color, tint)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("keeps white text readable on the filled button and the selected chip", () => {
    expect(contrast(T.white, DS.accentStrong)).toBeGreaterThanOrEqual(4.5);
  });
});
