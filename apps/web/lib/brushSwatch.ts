/**
 * The dress code's palette, painted: each swatch of the couple's palette is
 * drawn as one stroke of thick gouache on the card's paper (BrushSwatch.tsx).
 * This file holds the pure part: how much paint covers the paper for a given
 * colour, the stroke's outline, and how its name is set under it.
 */

/** sRGB relative luminance (WCAG), 0 for black to 1 for white. */
export function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const n = parseInt(h, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export type SwatchPaint = {
  /** How much the paint covers the paper: dark pigment almost fully, pale
   *  colours let the paper and the bristle marks show through. */
  opacity: number;
  /** A near-white colour that would vanish on the paper: it gets a deeper
   *  shadow and darker bristle marks so its edge still reads. */
  pale: boolean;
  /** A dark colour: thick and opaque, with a few chips where the paper shows. */
  dark: boolean;
};

/** Paint for a colour. A colour that does not parse (a CSS name, say) is
 *  painted as a mid tone. */
export function swatchPaint(color: string): SwatchPaint {
  const l = luminance(color) ?? 0.3;
  const t = Math.min(1, Math.max(0, (l - 0.1) / 0.75));
  return {
    opacity: Math.round((0.97 - 0.27 * t) * 100) / 100,
    pale: l > 0.75,
    dark: l < 0.15,
  };
}

/** A small seeded generator, so a stroke keeps its shape from one render
 *  (server or browser) to the next. */
function rand(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Width and height of the stroke in its viewBox (the board's 140 × 235). */
export const STROKE_W = 140;
export const STROKE_H = 235;

/**
 * The outline of one brush stroke: a tall rectangle whose long sides waver
 * a little and whose short ends are ragged, where the brush was set down and
 * lifted. The filter roughens it further; this gives each stroke its own
 * silhouette.
 */
export function strokePath(seed: number): string {
  const r = rand(seed + 1);
  const j = (amp: number) => (r() * 2 - 1) * amp;
  const f = (n: number) => Math.round(n * 10) / 10;
  const pts: [number, number][] = [];
  const W = STROKE_W;
  const H = STROKE_H;
  // top edge, left to right: ragged where the brush landed
  const topSteps = 9;
  for (let i = 0; i <= topSteps; i++) pts.push([(W * i) / topSteps + j(2), 6 + j(5) + (i === 0 || i === topSteps ? 5 : 0)]);
  // right side, top to bottom: long and almost straight
  const sideSteps = 6;
  const lean = j(3);
  for (let i = 1; i < sideSteps; i++) pts.push([W - 2 + j(1.6) + (lean * i) / sideSteps, (H * i) / sideSteps]);
  // bottom edge, right to left: the brush lifts, more ragged
  for (let i = topSteps; i >= 0; i--) pts.push([(W * i) / topSteps + j(2), H - 6 + j(7) - (i === 0 || i === topSteps ? 6 : 0)]);
  // left side, bottom to top
  for (let i = sideSteps - 1; i > 0; i--) pts.push([2 + j(1.6) + (lean * i) / sideSteps, (H * i) / sideSteps]);

  // Smooth the outline with quadratic curves through the midpoints.
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[pts.length - 1], pts[0]);
  let d = `M${f(start[0])} ${f(start[1])}`;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % pts.length]);
    d += `Q${f(p[0])} ${f(p[1])} ${f(m[0])} ${f(m[1])}`;
  }
  return `${d}Z`;
}

/** A swatch's name as it is set under the stroke: a two-word name goes on two
 *  lines, as on the board ("Dusty / blue"); any other name stays whole and
 *  wraps on its own. */
export function swatchLines(name: string): string[] {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.length === 2 ? words : words.length ? [words.join(" ")] : [];
}

/** How many columns the palette takes: one row up to three swatches, four in
 *  two pairs, five or six on two rows of three. */
export function paletteColumns(count: number): number {
  if (count <= 0) return 1;
  if (count === 4) return 2;
  return Math.min(count, 3);
}
