import { T } from "@/lib/theme";
import { STROKE_H, STROKE_W, swatchPaint, swatchShape } from "@/lib/brushSwatch";

/** Not a colour of the page: data for the filter, packed into a fill. Red
 *  carries a height or a load of paint, green the tone of a pass (0–1 each). */
function channels(red: number, green: number): string {
  const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0");
  return `#${byte(red)}${byte(green)}00`;
}

/** Height of the paint in its flat parts, in the 0–1 height map. */
const BASE_HEIGHT = 0.3;
/** Average height once the bristles are added (BASE_HEIGHT - 0.1 + half of
 *  the bristle mean): the tone map is centred on it. */
const MEAN_HEIGHT = 0.43;
/** sin(elevation) of the raking light: what a flat surface receives. */
const FLAT_LIGHT = Math.sin((50 * Math.PI) / 180);

/**
 * One colour of the dress code's palette, painted as a swatch of opaque,
 * matte gouache on the card's paper. All SVG, no image; the geometry comes
 * from `swatchShape` (lib/brushSwatch.ts), seeded so no two swatches match.
 *
 * Built in two stages, and the colour only comes in at the end:
 *
 * 1. Each pass of the brush is a band (a rotated rect) whose filter draws its
 *    bristle marks: noise stretched ~40:1 along the band, thick tufts and
 *    hair-thin lines mixed. It writes the paint's height in red and the
 *    pass's own tone (how loaded the brush was) in green; at the ends of the
 *    band, where the brush ran dry, the bristles break up and leave gaps.
 *    The bands are clipped by the swatch's outline, minus a few specks.
 *
 * 2. The whole swatch is then filtered once: the edge is roughened (crisp,
 *    never blurred), a rim of paint built up inside the edge, the height map
 *    (bristles + paper tooth + rim) lit from the top left, and the colour
 *    laid in, shifted lighter or darker by the pass tone, a slow drift and the
 *    paint's thickness, then shaded by the light. No drop shadow, no gloss.
 */
export function BrushSwatch({ color, seed, id }: { color: string; seed: number; id: string }) {
  const paint = swatchPaint(color);
  const shape = swatchShape(seed);
  const maskId = `${id}-m`;
  const passId = `${id}-p`;
  const finishId = `${id}-f`;
  const pad = 16;
  // How strongly the light models the paint: multiplicative on the colour,
  // plus an additive part so a near-white paint still shows its relief.
  const k = 0.42 * paint.relief;
  const c = paint.pale ? 0.32 : paint.dark ? 0.1 : 0.06;
  // Shade reads weaker on dark pigment, highlights stronger.
  const surface = paint.pale ? 1.5 : 1.3;
  return (
    <svg
      className="wp-brush"
      viewBox={`${-pad} ${-pad} ${STROKE_W + pad * 2} ${STROKE_H + pad * 2}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={-pad} y={-pad} width={STROKE_W + pad * 2} height={STROKE_H + pad * 2}>
          {/* The specks sit inside the outline: even-odd cuts them out. */}
          <path d={shape.outline + shape.specks} fill={T.white} fillRule="evenodd" />
        </mask>

        {shape.passes.map((p, i) => {
          // Red: how much paint the brush still carries along the band (the
          // dry-brush profile). Green: the tone of this pass, around 0.5.
          const stop = (load: number) => channels(load, 0.5 + (p.tone * 12) / 255);
          return (
            <linearGradient key={i} id={`${passId}-g${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={stop(0.25)} />
              <stop offset={p.dryTop} stopColor={stop(1)} />
              <stop offset={1 - p.dryBottom} stopColor={stop(1)} />
              <stop offset="1" stopColor={stop(0.2)} />
            </linearGradient>
          );
        })}

        {/* Stage 1: the bristles of one pass. Each pass sits at its own
            offset in the filter's space, so it samples its own noise. */}
        <filter id={passId} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.07 0.0018" numOctaves="3" seed={seed * 11 + 2} result="tufts" />
          <feTurbulence type="fractalNoise" baseFrequency="0.38 0.008" numOctaves="3" seed={seed * 17 + 5} result="hairs" />
          <feComposite in="tufts" in2="hairs" operator="arithmetic" k2="0.6" k3="0.5" k4="-0.05" result="mixed" />
          {/* Contrast: some bristles clump into ridges, some fade to nothing. */}
          <feComponentTransfer in="mixed" result="bristle">
            <feFuncR type="linear" slope="1.9" intercept="-0.5" />
            <feFuncA type="linear" slope="0" intercept="1" />
          </feComponentTransfer>
          {/* Where the paint holds: full in the body, bristle by bristle
              where the brush ran dry. Steep, so the breaks stay crisp. */}
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="load" />
          <feColorMatrix in="bristle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="bristleA" />
          <feComposite in="load" in2="bristleA" operator="arithmetic" k2="1" k3="0.75" k4="-0.72" result="hold" />
          <feComponentTransfer in="hold" result="coverage">
            <feFuncA type="linear" slope="6" intercept="0" />
          </feComponentTransfer>
          {/* Red: height (bristle ridges). Green: the pass's tone. */}
          <feColorMatrix in="bristle" type="matrix" values={`0.5 0 0 0 ${BASE_HEIGHT - 0.1}  0 0 0 0 0  0 0 0 0 0  0 0 0 0 1`} result="height" />
          <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 0 1" result="tone" />
          <feComposite in="height" in2="tone" operator="arithmetic" k2="1" k3="1" result="data" />
          <feComposite in="data" in2="coverage" operator="in" />
        </filter>

        {/* Stage 2: edge, rim, light and colour, once for the swatch. */}
        <filter id={finishId} x="-15%" y="-12%" width="130%" height="124%" colorInterpolationFilters="sRGB">
          {/* Fine bumps on the edge (~1 % of the width), kept sharp. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="2" seed={seed * 7 + 3} result="edgeNoise" />
          <feDisplacementMap in="SourceGraphic" in2="edgeNoise" scale="2.8" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feComponentTransfer in="rough" result="body">
            <feFuncA type="linear" slope="1.4" intercept="-0.2" />
          </feComponentTransfer>

          {/* Rim: paint pushed to the edge, a thin band just inside it. */}
          <feMorphology in="body" operator="erode" radius="1.4" result="inner" />
          <feComposite in="body" in2="inner" operator="out" result="band" />
          <feGaussianBlur in="band" stdDeviation="0.5" result="rim" />

          {/* Paper tooth, felt through the paint, and a slow drift in tone. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={seed * 5 + 1} result="tooth" />
          <feTurbulence type="fractalNoise" baseFrequency="0.016 0.011" numOctaves="2" seed={seed * 13 + 9} result="driftNoise" />
          {/* Grey only: the drift changes lightness, never the hue. */}
          <feColorMatrix in="driftNoise" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="drift" />

          {/* Height map, in alpha, for the light: bristles + tooth + rim. */}
          <feColorMatrix in="body" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="h0" />
          <feComposite in="h0" in2="body" operator="in" result="h1" />
          <feComposite in="h1" in2="tooth" operator="arithmetic" k2="1" k3="0.1" k4="-0.05" result="h2" />
          <feComposite in="h2" in2="rim" operator="arithmetic" k2="1" k3="0.3" result="heightMap" />
          <feDiffuseLighting in="heightMap" surfaceScale={surface} diffuseConstant="1" lightingColor={T.white} result="light">
            <feDistantLight azimuth="225" elevation="50" />
          </feDiffuseLighting>

          {/* Tone map around mid grey: lighter where the pass was thin,
              denser where the paint is thick or heaped at the rim. */}
          <feColorMatrix
            in="body"
            type="matrix"
            values={[0, 1, 2]
              .map(() => `-0.28 1 0 0 ${(0.28 * MEAN_HEIGHT).toFixed(3)}`)
              .concat("0 0 0 0 1")
              .join("  ")}
            result="t0"
          />
          <feComposite in="t0" in2="drift" operator="arithmetic" k2="1" k3="0.32" k4="-0.16" result="t1" />
          <feComposite in="t1" in2="rim" operator="arithmetic" k2="1" k3="-0.22" result="toneMap" />
          <feFlood floodColor={color} result="pigment" />
          <feBlend in="toneMap" in2="pigment" mode="soft-light" result="toned" />

          {/* Light it: ridges a little lighter, valleys a little darker,
              matte (diffuse only). */}
          <feComposite
            in="toned"
            in2="light"
            operator="arithmetic"
            k1={k}
            k2={1 - FLAT_LIGHT * k}
            k3={c}
            k4={-FLAT_LIGHT * c}
            result="lit"
          />
          <feComposite in="lit" in2="body" operator="in" />
        </filter>
      </defs>

      <g transform={`rotate(${shape.tilt} ${STROKE_W / 2} ${STROKE_H / 2})`} filter={`url(#${finishId})`}>
        <g mask={`url(#${maskId})`}>
          {shape.passes.map((p, i) => {
            const off = (i + 1) * 420;
            return (
              <rect
                key={i}
                x={off - p.w / 2}
                y={-p.len / 2}
                width={p.w}
                height={p.len}
                fill={`url(#${passId}-g${i})`}
                filter={`url(#${passId})`}
                transform={`translate(${p.cx} ${p.cy}) rotate(${p.angle}) translate(${-off} 0)`}
              />
            );
          })}
        </g>
        <path d={shape.hair} fill="none" stroke={channels(0.43, 0.5)} strokeWidth="0.8" strokeLinecap="round" />
      </g>
    </svg>
  );
}
