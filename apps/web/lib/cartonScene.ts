import { isMomentIcon, momentIcon } from "@union/shared";
import type { CARTON_MOMENTS } from "./cartonArt";

/**
 * The carton template's opening, as numbers: what shows at each point of the
 * scroll, and where each moment stands along the landscape. Pure, so it can
 * be tested without a browser; `carton/scenes.ts` applies it to the page.
 * The figures are Margot's prototype's, except where the length of a wedding
 * programme has to change them.
 */

const cl = (v: number) => Math.max(0, Math.min(1, v));
const ez = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const ez2 = (x: number) => x * x * (3 - 2 * x);

/** Scroll points of the opening, in screen heights. */
export type OpeningTimeline = { panEnd: number; travelEnd: number; exitEnd: number; total: number };

/** Where the card starts to leave and the venue to arrive. */
const VENUE = 4;
/** The venue is read slower than the rest: its stretch is this much longer. */
const VENUE_SLOW = 1.7;
/** Its last line is in place. */
export const VENUE_END = VENUE + 2 * VENUE_SLOW;
const PAN = 1.6;
/** Scroll per moment: a long programme travels further, at the same pace. */
const PER_MOMENT = 0.55;
const EXIT = 1.2;

/** How long the opening scrolls, for this many moments (none: it ends on the venue). */
export function openingTimeline(moments: number): OpeningTimeline {
  if (moments <= 0) return { panEnd: VENUE_END, travelEnd: VENUE_END, exitEnd: VENUE_END, total: VENUE_END };
  const panEnd = VENUE_END + PAN;
  const travelEnd = panEnd + Math.max(1, moments * PER_MOMENT);
  const exitEnd = travelEnd + EXIT;
  return { panEnd, travelEnd, exitEnd, total: exitEnd + 0.1 };
}

/** What the opening shows at `p` screen heights of scroll, each from 0 to 1. */
export function openingAt(p: number, tl: OpeningTimeline) {
  const t = Math.min(1, (p / 7.4) * 1.79);
  const v = VENUE + Math.max(0, p - VENUE) / VENUE_SLOW;
  const between = (from: number, to: number) => (to > from ? cl((p - from) / (to - from)) : 0);
  return {
    /** The date parts to the top and bottom. */
    split: ez(cl((t - 0.03) / 0.19)),
    /** The photo appears between them. */
    photo: ez(cl((t - 0.18) / 0.22)),
    /** The photo turns into the card. */
    flip: ez2(cl((t - 0.54) / 0.34)),
    /** The card leaves upwards, the venue comes up. */
    leave: cl(v - VENUE),
    /** The venue's lines settle one after the other. */
    venue: cl((v - VENUE - 0.35) / 1.45),
    /** The view slides to the programme. */
    pan: ez2(between(VENUE_END, tl.panEnd)),
    /** The car goes from the first moment to the last. */
    travel: between(tl.panEnd, tl.travelEnd),
    /** The car drives off. */
    exit: between(tl.travelEnd, tl.exitEnd),
  };
}

/** The landscape's drawing, in its own pixels. */
const LAND = { w: 1840, h: 410 };

export type FriezeDay = { start: number; end: number; stations: { x: number; width: number }[] };

/**
 * Where everything stands along the landscape, in pixels, for a screen
 * `w` × `h`: `days` gives, day by day, which moments need a wide place (two
 * drawings side by side).
 */
export function friezeLayout(days: readonly (readonly boolean[])[], w: number, h: number) {
  const pitch = Math.max(120, Math.min(156, w * 0.38));
  const gap = Math.max(36, w * 0.1);
  let x = w * 1.55 - pitch / 2;
  const placed: FriezeDay[] = days.map((moments, i) => {
    if (i) x += gap;
    const start = x;
    const stations = moments.map((wide) => {
      const width = wide ? pitch * 1.7 : pitch;
      const at = { x: x + width / 2, width };
      x += width;
      return at;
    });
    return { start, end: x, stations };
  });
  const all = placed.flatMap((d) => d.stations);
  const last = all.length ? all[all.length - 1].x : w * 1.5;
  const landH = Math.min(0.34 * h, ((w * 0.98) / 560) * 405);
  const landW = (landH * LAND.w) / LAND.h;
  const scale = landH / 405;
  const carW = 270 * scale;
  return {
    gap,
    days: placed,
    trackWidth: last + w * 0.5,
    /** How far the view travels until the last moment is centred. */
    travel: Math.max(w, last - w / 2),
    landH,
    landTravel: Math.max(0, landW - w),
    car: {
      width: carW,
      top: h - landH + 0.805 * landH - (carW * 209 * 0.92) / 580,
      /** Its centre: parked at the venue, then on the road. */
      parked: 431 * scale,
      road: w * 0.5,
    },
  };
}
export type FriezeLayout = ReturnType<typeof friezeLayout>;

/** A day's heading stays in view while any of its moments is passing. */
export function dayHeadX(day: FriezeDay, headWidth: number, centre: number): number {
  const lo = day.start + headWidth / 2;
  const hi = day.end - headWidth / 2;
  return hi < lo ? (day.start + day.end) / 2 : Math.max(lo, Math.min(hi, centre));
}

export type CartonDrawing = keyof typeof CARTON_MOMENTS | "pool" | "sunrise" | "gift";

/** The programme's icon names, in this template's drawings. */
const BY_ICON = {
  petanque: "petanque",
  sunrise: "sunrise",
  rings: "arch",
  cocktail: "toast",
  dinner: "table",
  gift: "gift",
  party: "party",
  brunch: "pool",
} as const satisfies Record<string, CartonDrawing>;

/**
 * The drawings beside a moment: the couple's pick, else guessed from the
 * title. The template draws a few things the icon list has no name for (the
 * guests arriving, the cake, beach volley), found by title only.
 */
export function cartonDrawings(icon: unknown, title: string): CartonDrawing[] {
  const guess = !isMomentIcon(icon);
  if (guess && /g[âa]teau|pi[èe]ce mont[ée]e|\bcake\b/i.test(title)) return ["cake"];
  if (guess && /arriv|accueil|welcome/i.test(title) && !/d[îi]ner|dinner|p[ée]tanque|cocktail|ap[ée]ro|drinks/i.test(title)) return ["arrival"];
  const main = BY_ICON[momentIcon(icon, title)];
  if (/volley/i.test(title)) return main === "pool" ? ["pool", "volley"] : guess ? ["volley"] : [main];
  return [main];
}

/**
 * The size of a line of script on the card, in % of the card's width: as big
 * as `max`, smaller for a longer line, so a long name stays on the card.
 */
export function cardLineSize(text: string, max: number, room = 68): number {
  const len = Math.max(1, [...text.trim()].length);
  return Number(Math.min(max, room / (len * 0.44)).toFixed(2));
}

/** A venue line this long is read below the opening, not in it. */
export const OPENING_LINE_MAX = 220;

/** The line about the venue, cut where the couple cut it, else by sentence. */
export function venueLines(text: string): string[] {
  const own = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  if (own.length > 1) return own;
  return (text.match(/[^.!?…]+[.!?…]*\s*/g) ?? []).map((s) => s.trim()).filter(Boolean);
}

export type FaqIcon = "people" | "gift" | "mail" | "car" | "bed" | "question";

const FAQ_WORDS: [FaqIcon, RegExp][] = [
  ["people", /enfant|b[ée]b[ée]|children|kids|child|\+1|accompagn|plus one/i],
  ["gift", /cadeau|liste|urne|cagnotte|gift|registry/i],
  ["bed", /dormir|loger|h[ôo]tel|chambre|h[ée]bergement|sleep|stay|room|accommodation/i],
  ["car", /venir|rendre|voiture|navette|parking|garer|taxi|train|avion|car\b|shuttle|get there|drive/i],
  ["mail", /contact|adresser|joindre|question|reach|who do/i],
];

/** The small drawing beside a question, from its words. */
export function faqIcon(question: string): FaqIcon {
  return FAQ_WORDS.find(([, re]) => re.test(question))?.[0] ?? "question";
}

const CIVIL = /mairie|civil|town hall|city hall/i;

/**
 * The day printed on the card: the ceremony's, not the first day of the
 * festivities. A civil ceremony only counts when it is the only one (many
 * couples sign at the town hall days before). No ceremony in the programme:
 * the first day. `days` is the programme in order.
 */
export function ceremonyDay(
  days: readonly { date: string; moments: readonly { icon: unknown; title: string }[] }[],
  firstDay: string | null,
): string | null {
  const ceremonies = days.flatMap((d) =>
    d.moments.filter((m) => momentIcon(m.icon, m.title) === "rings").map((m) => ({ date: d.date, title: m.title })),
  );
  return (ceremonies.find((c) => !CIVIL.test(c.title)) ?? ceremonies[0])?.date ?? firstDay;
}
