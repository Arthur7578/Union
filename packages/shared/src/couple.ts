/** The couple's two first names, in the order they are shown. */
type Names = { partner_one?: string | null; partner_two?: string | null };
type Couple = Names & { owner_partner?: number | null };

const clean = (s: string | null | undefined) => s?.trim() || null;

/** The first name of the partner who owns the account, whichever comes first. */
export function ownerFirstName(wedding: Couple | null | undefined): string | null {
  return clean(wedding?.owner_partner === 2 ? wedding.partner_two : wedding?.partner_one);
}

/** The first name of the owner's partner, whichever comes first. */
export function partnerFirstName(wedding: Couple | null | undefined): string | null {
  return clean(wedding?.owner_partner === 2 ? wedding.partner_one : wedding?.partner_two);
}

type Me = { userId: string | null; collaboratorId: string | null };
type Accounts = { owner_id: string; partner_collaborator_id?: string | null };

/** Whether the signed-in person is known to be one of the couple: the owner, or
 *  the partner's linked account. Their name is then the wedding's. */
export function isOneOfCouple(wedding: Accounts, me: Me): boolean {
  if (me.userId !== null && wedding.owner_id === me.userId) return true;
  return me.collaboratorId !== null && me.collaboratorId === wedding.partner_collaborator_id;
}

/** What to call the signed-in person on this wedding, or null when Union does
 *  not know: a co-organiser is never called by the owner's name. */
export function nameOnWedding(
  wedding: (Couple & Accounts) | null | undefined,
  me: Me & { profileName: string | null | undefined },
): string | null {
  const own = clean(me.profileName);
  if (!wedding || !me.userId || !isOneOfCouple(wedding, me)) return own;
  return (wedding.owner_id === me.userId ? ownerFirstName(wedding) : partnerFirstName(wedding)) ?? own;
}

/** Whether to ask the signed-in person for their name: Union has none, and it
 *  is theirs to give in their profile (the couple's is set on the wedding).
 *  `oneOfCouple` is null while that is not known yet. */
export function shouldAskName(name: string | null | undefined, oneOfCouple: boolean | null): boolean {
  return !clean(name) && oneOfCouple === false;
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
