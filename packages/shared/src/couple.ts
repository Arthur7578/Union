/** The couple's two first names, in the order they are shown. */
type Names = { partner_one?: string | null; partner_two?: string | null };

const clean = (s: string | null | undefined) => s?.trim() || null;

/** The first name of the partner who owns the account, whichever comes first. */
export function ownerFirstName(wedding: (Names & { owner_partner?: number | null }) | null | undefined): string | null {
  return clean(wedding?.owner_partner === 2 ? wedding.partner_two : wedding?.partner_one);
}

/** Whether `next` is the same two names the other way round: the couple
 *  retyped them to change the order, so it is a swap and not two new names. */
export function isNameSwap(now: Names, next: Names): boolean {
  const [one, two] = [clean(now.partner_one), clean(now.partner_two)];
  return one !== null && two !== null && one !== two && clean(next.partner_one) === two && clean(next.partner_two) === one;
}
