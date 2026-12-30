import { type GuestModuleKey, type GuestModules } from "./guestModules";
import { GUEST_PAGE_TEMPLATES, isBespokeTemplate, type GuestPageTemplate } from "./guestPage";

/**
 * What each look of the guest page draws: the one place that says it. The
 * couple's screens read it to mark a part "hidden with this look" instead of
 * letting it vanish (#238); a new look, or a look that starts drawing a part,
 * is declared here.
 */

/**
 * What the couple writes, in the order guests meet it. "card" is the text of
 * the invitation card in its envelope; "details" the photos, the venue's line
 * and facts, and the outfit ideas. The others are the page's own parts.
 */
export const PAGE_BLOCKS = ["card", "word", "weekend", "venue", "travel", "dress", "details", "faq"] as const;
export type PageBlock = (typeof PAGE_BLOCKS)[number];

const NOT_DRAWN: Record<GuestPageTemplate, readonly PageBlock[]> = {
  classic: ["details"],
  medallion: ["card", "word", "travel"],
  carton: ["card", "travel"],
  // Its words are part of the drawing: nothing the couple writes here shows.
  voyage: PAGE_BLOCKS,
};

export function isPageBlock(value: unknown): value is PageBlock {
  return typeof value === "string" && (PAGE_BLOCKS as readonly string[]).includes(value);
}

/** The block's switch, when it has one: the card and the details have none. */
export function blockModule(block: PageBlock): GuestModuleKey | null {
  return block === "card" || block === "details" ? null : block;
}

export function lookShows(template: GuestPageTemplate, block: PageBlock): boolean {
  return !NOT_DRAWN[template].includes(block);
}

export function hiddenBlocks(template: GuestPageTemplate): PageBlock[] {
  return PAGE_BLOCKS.filter((b) => !lookShows(template, b));
}

/** The looks that show a block, to say where a hidden one comes back. */
export function looksShowing(block: PageBlock): GuestPageTemplate[] {
  return GUEST_PAGE_TEMPLATES.filter((look) => lookShows(look, block));
}

/** The looks that draw the little picture chosen for each moment. */
export function lookDrawsMoments(template: GuestPageTemplate): boolean {
  return template !== "classic" && !isBespokeTemplate(template);
}

const reachesGuests = (template: GuestPageTemplate, modules: GuestModules, block: PageBlock) => {
  const key = blockModule(block);
  return lookShows(template, block) && (key === null || modules[key]);
};

/**
 * Where the couple stands: the parts this look shows and they left on, told
 * apart by whether something is written. The card has a default text, the
 * details are extras and carpooling has nothing to write: none is counted, so
 * the couple is never told something is missing when nothing is.
 */
export function pageProgress(
  template: GuestPageTemplate,
  modules: GuestModules,
  written: (block: GuestModuleKey) => boolean,
): { ready: PageBlock[]; toWrite: PageBlock[] } {
  const ready: PageBlock[] = [];
  const toWrite: PageBlock[] = [];
  for (const block of PAGE_BLOCKS) {
    const key = blockModule(block);
    if (key === null || key === "travel" || !reachesGuests(template, modules, block)) continue;
    (written(key) ? ready : toWrite).push(block);
  }
  return { ready, toWrite };
}

/** The next block to write after this one, among those guests will see. */
export function followingBlock(template: GuestPageTemplate, modules: GuestModules, block: PageBlock): PageBlock | null {
  return (
    PAGE_BLOCKS.slice(PAGE_BLOCKS.indexOf(block) + 1).find(
      (b) => b !== "travel" && reachesGuests(template, modules, b),
    ) ?? null
  );
}
