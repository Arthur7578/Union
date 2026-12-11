import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CSS_VARS, P } from "@/lib/theme";
import { luminance } from "@/lib/brushSwatch";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** Variables that come from somewhere other than CSS_VARS: next/font sets
 *  these on <html> through the font classNames in app/layout.tsx. */
const PROVIDED_ELSEWHERE = new Set([
  "--font-serif",
  "--font-sans",
  "--font-ds",
]);

describe("globals.css", () => {
  it("carries no colour literals — colours come from lib/theme.ts", () => {
    const literals = css.match(
      /#[0-9a-fA-F]{3,8}(?![0-9A-Za-z_-])|\b(?:rgb|rgba|hsl|hsla|oklch|color-mix)\(/g,
    );
    expect(literals).toBeNull();
  });

  it("only reads custom properties that are defined", () => {
    const used = new Set(
      [...css.matchAll(/var\((--[a-zA-Z0-9-]+)/g)].map((m) => m[1]),
    );
    const undefinedVars = [...used].filter(
      (name) => !(name in CSS_VARS) && !PROVIDED_ELSEWHERE.has(name),
    );
    expect(undefinedVars).toEqual([]);
  });
});

describe("CSS_VARS", () => {
  it("resolves every variable to a concrete colour", () => {
    for (const [name, value] of Object.entries(CSS_VARS)) {
      expect(value, name).toMatch(/^(#[0-9A-Fa-f]{6}|rgba\([\d.,\s]+\))$/);
    }
  });
});

describe("P (the guest stationery)", () => {
  // The colours guest text is set in must pass WCAG AA (4.5:1) on the paper
  // and on the cards; the painted accents are for shapes only.
  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a)!, luminance(b)!];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  for (const ink of ["ink", "inkSoft", "olive", "oliveDeep", "sageDeep"] as const) {
    it(`${ink} reads on paper and card`, () => {
      expect(ratio(P[ink], P.paper)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(P[ink], P.card)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("onOlive reads on the olive buttons", () => {
    expect(ratio(P.onOlive, P.olive)).toBeGreaterThanOrEqual(4.5);
  });
  it("carries the six colours of the couple's board", () => {
    expect([P.sage, P.olive, P.dustyBlue, P.lavenderGrey, P.lavender, P.ivory]).toEqual([
      "#A3AD94", "#58632F", "#6F89A5", "#9C9BB2", "#B9B4D2", "#F1EEE4",
    ]);
  });
});
