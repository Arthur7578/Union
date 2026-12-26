import { T } from "@/lib/theme";

/** The colours a group can take. The background is what is stored; the name is a key of `groups.colors`. */
export const PALETTE = [
  { bg: T.accentPink, ring: T.ringRose, name: "rosewood" },
  { bg: T.greenBg, ring: T.ringSage, name: "sage" },
  { bg: T.amberBg, ring: T.ringAmber, name: "amber" },
  { bg: T.blueBg, ring: T.ringSlate, name: "slate" },
  { bg: T.blushBg, ring: T.ringRose, name: "blush" },
  { bg: T.sandBg, ring: T.taupe, name: "sand" },
] as const;

export function paletteFor(color: string | null | undefined) {
  if (!color) return PALETTE[0];
  return PALETTE.find((p) => p.bg === color) ?? PALETTE[0];
}
