/** The couple's two first names, in the order they are shown. */
type Names = { partner_one?: string | null; partner_two?: string | null };
type Couple = Names & { owner_partner?: number | null };

const clean = (s: string | null | undefined) => s?.trim() || null;

/** The first name of the partner who owns the account, whichever comes first. */
export function ownerFirstName(wedding: Couple | null | undefined): string | null {
  return clean(wedding?.owner_partner === 2 ? wedding.partner_two : wedding?.partner_one);
}

export type CouplePerson = {
  /** Which column holds the name: `partner_one` is shown first. */
  slot: "partner_one" | "partner_two";
  name: string | null;
  isOwner: boolean;
  /** How many guests are tied to this person alone (parent, sibling…). */
  ties: number;
};

/** The two people of the couple, in the order they are shown. `tiesTo` lists
 *  the guests' `couple_tie_to`; a tie to both belongs to neither alone. */
export function couplePeople(wedding: Couple, tiesTo: readonly (string | null)[]): [CouplePerson, CouplePerson] {
  const ownerSlot = wedding.owner_partner === 2 ? "partner_two" : "partner_one";
  const person = (slot: CouplePerson["slot"], to: string): CouplePerson => ({
    slot,
    name: clean(wedding[slot]),
    isOwner: slot === ownerSlot,
    ties: tiesTo.filter((x) => x === to).length,
  });
  return [person("partner_one", "one"), person("partner_two", "two")];
}

/** Whether `typed` is the other partner's name: whoever types it wants to
 *  change the order, not to rename this person. */
export function isOtherName(typed: string, other: string | null): boolean {
  return other !== null && typed.trim().toLowerCase() === other.trim().toLowerCase();
}
