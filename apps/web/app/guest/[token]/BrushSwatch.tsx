import { P, T } from "@/lib/theme";
import { STROKE_H, STROKE_W, strokePath, swatchPaint } from "@/lib/brushSwatch";

/**
 * One colour of the dress code's palette, painted as a stroke of thick
 * gouache: ragged ends where the brush landed and lifted, long bristle marks
 * down its length, paper showing through pale colours. All SVG, no image.
 *
 * Filter, in order: the outline is roughened (noise that varies fast across
 * and slowly down, so the ends tear and the sides only waver); bristle noise,
 * stretched down the stroke, breaks the paint where the brush ran dry at the
 * ends; the colour is laid in and streaked lighter and darker along the
 * bristles; then a hair of shadow lifts it off the paper.
 */
export function BrushSwatch({ color, seed, id }: { color: string; seed: number; id: string }) {
  const paint = swatchPaint(color);
  const fid = `${id}-f`;
  const gid = `${id}-g`;
  const pad = 14;
  return (
    <svg
      className="wp-brush"
      viewBox={`${-pad} ${-pad} ${STROKE_W + pad * 2} ${STROKE_H + pad * 2}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Paint thins out over the last few millimetres of each end. */}
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={T.white} stopOpacity="0" />
          <stop offset="0.09" stopColor={T.white} stopOpacity="1" />
          <stop offset="0.86" stopColor={T.white} stopOpacity="1" />
          <stop offset="1" stopColor={T.white} stopOpacity="0" />
        </linearGradient>
        <filter id={fid} x="-10%" y="-8%" width="120%" height="116%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.09 0.018" numOctaves="3" seed={seed * 7 + 3} result="edgeNoise" />
          <feDisplacementMap in="SourceGraphic" in2="edgeNoise" scale="10" xChannelSelector="R" yChannelSelector="G" result="edged" />
          <feColorMatrix in="edged" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="shapeA" />

          {/* Bristles: very fine across, long down the stroke. */}
          <feTurbulence type="fractalNoise" baseFrequency="0.32 0.007" numOctaves="3" seed={seed * 13 + 1} result="bristle" />
          <feColorMatrix in="bristle" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0" result="bristleA" />
          {/* Where the paint is thin (the ends), the bristle marks decide
              where it holds: a dry-brush break-up, solid in the middle. */}
          <feComposite in="shapeA" in2="bristleA" operator="arithmetic" k1="0" k2="1" k3="0.9" k4="-0.45" result="mix" />
          <feComponentTransfer in="mix" result="loose">
            <feFuncA type="linear" slope="2.4" intercept="-0.3" />
          </feComponentTransfer>
          {/* …and never outside the stroke's outline. */}
          <feComposite in="loose" in2="shapeA" operator="in" result="coverage" />
          {paint.dark ? (
            <>
              {/* Dark pigment: a few chips where the dried paint flaked. */}
              <feTurbulence type="fractalNoise" baseFrequency="0.14 0.06" numOctaves="2" seed={seed * 5 + 11} result="chipNoise" />
              <feColorMatrix in="chipNoise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -80 0 0 0 62" result="chips" />
              <feComposite in="coverage" in2="chips" operator="in" result="painted" />
            </>
          ) : (
            <feOffset in="coverage" dx="0" dy="0" result="painted" />
          )}

          {/* The colour, streaked a few percent lighter or darker along the
              bristles (blended on the opaque pigment so it keeps its hue),
              then laid where the paint holds, as thick as the colour allows. */}
          <feFlood floodColor={color} result="pigment" />
          <feTurbulence type="fractalNoise" baseFrequency="0.16 0.006" numOctaves="3" seed={seed * 3 + 5} result="streakNoise" />
          <feColorMatrix
            in="streakNoise"
            type="matrix"
            values={
              paint.pale
                ? "0.16 0 0 0 0.9  0.16 0 0 0 0.9  0.16 0 0 0 0.9  0 0 0 0 1"
                : "0.6 0 0 0 0.2  0.6 0 0 0 0.2  0.6 0 0 0 0.2  0 0 0 0 1"
            }
            result="streaks"
          />
          <feBlend in="streaks" in2="pigment" mode={paint.pale ? "multiply" : "soft-light"} result="streaked" />
          <feComposite in="streaked" in2="painted" operator="in" result="laid" />
          <feComponentTransfer in="laid" result="stroke">
            <feFuncA type="linear" slope={paint.opacity} />
          </feComponentTransfer>

          <feDropShadow
            in="stroke"
            dx="0"
            dy="1.2"
            stdDeviation={paint.pale ? 1.1 : 0.9}
            floodColor={P.ink}
            floodOpacity={paint.pale ? 0.16 : 0.08}
          />
        </filter>
      </defs>
      <path d={strokePath(seed)} fill={`url(#${gid})`} filter={`url(#${fid})`} />
    </svg>
  );
}
