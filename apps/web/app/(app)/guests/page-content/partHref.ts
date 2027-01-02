import type { LookWordGroup, PageBlock } from "@union/shared";

/** Where one part of the guest page is written: the card has its own editor. */
export function partHref(block: PageBlock): string {
  return block === "card" ? "/guests/faire-part" : `/guests/page-content?part=${block}`;
}

/** Where the look's own sentences are written, or one group of them. */
export const wordsHref = (group?: LookWordGroup) => `/guests/page-content?part=words${group ? `#pc-words-${group}` : ""}`;
