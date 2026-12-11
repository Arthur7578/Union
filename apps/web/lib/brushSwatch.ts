/**
 * The dress code's palette, painted: each swatch of the couple's palette is
 * drawn as a swatch of opaque gouache on the card's paper (BrushSwatch.tsx).
 * This file holds the pure part: how a colour's relief is modelled, the
 * swatch's geometry (outline, passes of the brush, specks, a stray hair, a
 * tilt), and how its name is set under it.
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
  /** A near-white colour that would vanish on the paper: it is read through
   *  its relief, so its light and shade are stronger. */
  pale: boolean;
  /** A dark colour: highlights do the work, shade barely shows on it. */
  dark: boolean;
  /** How strongly the raking light models the paint's ridges, 0 to 1. */
  relief: number;
};

/** Paint for a colour. A colour that does not parse (a CSS name, say) is
 *  painted as a mid tone. All colours are laid opaque (gouache); only the
 *  modelling of the relief changes with the colour. */
export function swatchPaint(color: string): SwatchPaint {
  const l = luminance(color) ?? 0.3;
  const pale = l > 0.75;
  const dark = l < 0.15;
  return { pale, dark, relief: pale ? 1 : dark ? 0.7 : 0.8 };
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

/** Smooth 1D value noise in [-1, 1], one value per unit of `t`. */
function noise1(r: () => number, n: number): (t: number) => number {
  const v = Array.from({ length: n + 2 }, () => r() * 2 - 1);
  return (t) => {
    const i = Math.max(0, Math.min(n, Math.floor(t)));
    const f = t - i;
    const u = (1 - Math.cos(f * Math.PI)) / 2;
    return v[i] * (1 - u) + v[i + 1] * u;
  };
}

const f1 = (n: number) => Math.round(n * 10) / 10;

/** One pass of the brush: a band of paint laid across the swatch at a slight
 *  angle, its own load of paint (tone) and its own bristle marks. */
export type BrushPass = {
  /** Centre of the band, in viewBox units. */
  cx: number;
  cy: number;
  /** Width across the bristles and length along the stroke. */
  w: number;
  len: number;
  /** Degrees from vertical. */
  angle: number;
  /** Lightness of the paint in this pass, -1 (heavily loaded) to 1 (thin). */
  tone: number;
  /** Where along its length the brush starts to run dry (0 to 0.5): the
   *  share of the band at each end where paper shows through the bristles. */
  dryTop: number;
  dryBottom: number;
};

export type SwatchShape = {
  /** The swatch's outline: a hand-painted rectangle with bumpy sides,
   *  unequal rounded corners and short ragged tufts at the top and bottom. */
  outline: string;
  /** Small holes where the paper shows through the dry paint. */
  specks: string;
  /** One stray bristle hair left at an edge. */
  hair: string;
  /** The passes of the brush, first (the whole body) to last. */
  passes: BrushPass[];
  /** A faint tilt, in degrees, as the swatch was painted by hand. */
  tilt: number;
};

/**
 * The geometry of one painted swatch, from a seed: no two seeds share an
 * outline or a stroke layout, and a seed always gives the same swatch (server
 * and browser). The filter in BrushSwatch.tsx adds the fine edge roughness,
 * the bristles, the relief and the paper grain.
 */
export function swatchShape(seed: number): SwatchShape {
  const r = rand(seed * 31 + 7);
  const j = (amp: number) => (r() * 2 - 1) * amp;
  const W = STROKE_W;
  const H = STROKE_H;

  // Each swatch its own size (±6 %), place and baseline.
  const w = W * (1 + j(0.06)) - 8;
  const h = H * (1 + j(0.05)) - 16;
  const x0 = (W - w) / 2 + j(2);
  const y0 = (H - h) / 2 + j(3);
  const radii = [0, 0, 0, 0].map(() => W * (0.08 + r() * 0.07));

  // Walk the rounded rectangle clockwise from the top-left corner, one point
  // every couple of units, and push each point out or in along its normal.
  const big = noise1(r, 40);
  const ragged = noise1(r, 160);
  const perimeter = 2 * (w + h);
  const step = 2.2;
  const count = Math.round(perimeter / step);
  // Tufts: clustered short peaks where the brush landed (top) and lifted (bottom).
  const tufts: { at: number; len: number; half: number }[] = [];
  for (const edge of [0, 1]) {
    const clusters = 2 + Math.floor(r() * 2);
    for (let c = 0; c < clusters; c++) {
      const centre = 0.12 + r() * 0.76;
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const along = centre + j(0.07);
        tufts.push({
          // top edge runs from w·0 to w·1 of the perimeter, bottom from w+h to 2w+h (reversed)
          at: edge === 0 ? along * w : w + h + (1 - along) * w,
          len: W * (0.02 + r() * 0.04) * (edge === 1 ? 1.2 : 1),
          half: W * (0.004 + r() * 0.007),
        });
      }
    }
  }

  const pts: string[] = [];
  for (let i = 0; i < count; i++) {
    const s = (i / count) * perimeter;
    const [px, py, nx, ny, side] = onRoundRect(s, x0, y0, w, h, radii);
    // Large wobble (1–3 % of W, wavelength 10–25 %) all round, stronger on the
    // sides where the brush was dabbed; ragged peaks on the ends.
    const t = (s / perimeter) * 38;
    let d = big(t) * (side ? 2.6 : 1.4);
    if (!side) d += Math.max(0, ragged((s / perimeter) * 150)) * 2.4 - 0.6;
    // Tufts in a cluster overlap: the tallest one wins, they do not stack.
    let tuft = 0;
    for (const tf of tufts) {
      const dist = Math.abs(s - tf.at);
      if (dist < tf.half * 2) tuft = Math.max(tuft, tf.len * (1 - dist / (tf.half * 2)));
    }
    d += tuft;
    pts.push(`${f1(px + nx * d)} ${f1(py + ny * d)}`);
  }
  const outline = `M${pts.join("L")}Z`;

  // 2–5 specks of bare paper, mostly near the ends where the paint ran dry.
  const nSpecks = 2 + Math.floor(r() * 4);
  let specks = "";
  for (let i = 0; i < nSpecks; i++) {
    const nearEnd = r() < 0.7;
    const sx = x0 + w * (0.12 + r() * 0.76);
    const sy = nearEnd
      ? r() < 0.5
        ? y0 + h * (0.03 + r() * 0.1)
        : y0 + h * (0.85 + r() * 0.1)
      : y0 + h * (0.2 + r() * 0.6);
    const rx = 0.5 + r() * 1.1;
    const ry = rx * (1.4 + r() * 1.6);
    specks += speckPath(sx, sy, rx, ry, r);
  }

  // One stray hair, off the top or bottom edge, gently curved.
  const top = r() < 0.4;
  const hx = x0 + w * (0.2 + r() * 0.6);
  const hy = top ? y0 + 3 : y0 + h - 3;
  const hl = W * (0.05 + r() * 0.05) * (top ? -1 : 1);
  const hair = `M${f1(hx)} ${f1(hy)}Q${f1(hx + j(3))} ${f1(hy + hl * 0.6)} ${f1(hx + j(5))} ${f1(hy + hl)}`;

  // The passes: a first one that covers the body, then 2–4 overlapping bands,
  // 40–60 % of the width, each at its own angle, start and end.
  const passes: BrushPass[] = [
    {
      cx: x0 + w / 2,
      cy: y0 + h / 2 + j(2),
      w: w + 24,
      len: h + 6,
      angle: j(1.5),
      tone: j(0.3),
      dryTop: 0.05 + r() * 0.04,
      dryBottom: 0.08 + r() * 0.06,
    },
  ];
  const more = 2 + Math.floor(r() * 3);
  for (let i = 0; i < more; i++) {
    const across = (i + 0.5) / more + j(0.12);
    const len = h * (0.55 + r() * 0.5);
    const startsAtTop = r() < 0.5;
    passes.push({
      cx: x0 + w * across,
      cy: startsAtTop ? y0 + len / 2 - 6 + j(6) : y0 + h - len / 2 + 6 + j(6),
      w: W * (0.4 + r() * 0.2),
      len,
      angle: (r() < 0.5 ? -1 : 1) * (2 + r() * 7),
      tone: j(1),
      dryTop: startsAtTop ? 0.04 : 0.15 + r() * 0.1,
      dryBottom: startsAtTop ? 0.15 + r() * 0.1 : 0.05,
    });
  }

  return { outline, specks, hair, passes, tilt: Math.round(j(1.6) * 10) / 10 };
}

/** The point at arc length `s` on a rounded rectangle walked clockwise from
 *  the top-left, with its outward normal and whether it is on a long side. */
function onRoundRect(
  s: number,
  x: number,
  y: number,
  w: number,
  h: number,
  rad: number[],
): [number, number, number, number, boolean] {
  // Straight runs with the corners folded in: corners are short next to the
  // sides, so arc length is approximated by the straight perimeter.
  let px: number, py: number, side: boolean;
  if (s < w) [px, py, side] = [x + s, y, false];
  else if (s < w + h) [px, py, side] = [x + w, y + (s - w), true];
  else if (s < 2 * w + h) [px, py, side] = [x + w - (s - w - h), y + h, false];
  else [px, py, side] = [x, y + h - (s - 2 * w - h), true];
  // Pull points near a corner onto its arc.
  const corners: [number, number, number][] = [
    [x, y, rad[0]],
    [x + w, y, rad[1]],
    [x + w, y + h, rad[2]],
    [x, y + h, rad[3]],
  ];
  for (const [cx, cy, cr] of corners) {
    const ox = cx === x ? cx + cr : cx - cr;
    const oy = cy === y ? cy + cr : cy - cr;
    const inX = cx === x ? px < ox : px > ox;
    const inY = cy === y ? py < oy : py > oy;
    if (inX && inY) {
      const a = Math.atan2(py - oy, px - ox);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      return [ox + nx * cr, oy + ny * cr, nx, ny, false];
    }
  }
  const n: [number, number] =
    s < w ? [0, -1] : s < w + h ? [1, 0] : s < 2 * w + h ? [0, 1] : [-1, 0];
  return [px, py, n[0], n[1], side];
}

/** A small irregular blob (a speck of bare paper). */
function speckPath(cx: number, cy: number, rx: number, ry: number, r: () => number): string {
  const n = 7;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.7 + r() * 0.5;
    d += `${i ? "L" : "M"}${f1(cx + Math.cos(a) * rx * k)} ${f1(cy + Math.sin(a) * ry * k)}`;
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
