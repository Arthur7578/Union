import type { PageBlock } from "@union/shared";

/** Where one part of the guest page is written: the card has its own editor. */
export function partHref(block: PageBlock): string {
  return block === "card" ? "/guests/faire-part" : `/guests/page-content?part=${block}`;
}
