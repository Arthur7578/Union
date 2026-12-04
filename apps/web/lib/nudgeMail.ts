/**
 * The mailto links of a manual nudge: every waiting guest in Bcc, split into
 * as few emails as fit. Mail apps cut a mailto link off somewhere around
 * 2,000 characters (Outlook on Windows, some Android apps), and a cut link
 * drops guests from the Bcc without a word, while the couple then notes
 * them as nudged. Each link stays under `maxLength`.
 */
export const MAILTO_MAX_LENGTH = 1900;

/** An address in a mailto list: "@" needs no escaping there (RFC 6068), so
 *  it stays readable and short; anything else unusual is escaped. */
function address(email: string): string {
  return encodeURIComponent(email.trim()).replace(/%40/g, "@");
}

export type NudgeBatch<G> = { guests: G[]; mailto: string };

export function nudgeBatches<G extends { email: string }>(
  guests: readonly G[],
  subject: string,
  body: string,
  maxLength: number = MAILTO_MAX_LENGTH,
): NudgeBatch<G>[] {
  const tail = `&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const link = (list: G[]) => `mailto:?bcc=${list.map((g) => address(g.email)).join(",")}${tail}`;
  const batches: NudgeBatch<G>[] = [];
  let current: G[] = [];
  for (const g of guests) {
    // A batch always takes at least one guest, however long the text.
    if (current.length > 0 && link([...current, g]).length > maxLength) {
      batches.push({ guests: current, mailto: link(current) });
      current = [];
    }
    current.push(g);
  }
  if (current.length > 0) batches.push({ guests: current, mailto: link(current) });
  return batches;
}
