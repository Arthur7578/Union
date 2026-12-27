import { lookShows, type GuestPageTemplate } from "@union/shared";
import { CARTON_DA_VARS, GUEST_DA_VARS } from "@/lib/theme";

/**
 * What a full-screen flow (the reply, the group link's name step) wears
 * under each look. The medallion keeps the stationery's colours, as its
 * reply does.
 */
export function guestLookVars(template: GuestPageTemplate): Record<string, string> {
  return template === "carton" ? CARTON_DA_VARS : GUEST_DA_VARS;
}

/**
 * Whether guests meet the invitation card in its envelope before the page.
 * The other looks open on a cover of their own, for the personal link and
 * the group link alike, so the card and its text are not part of them.
 */
export function opensOnInvitationCard(template: GuestPageTemplate): boolean {
  return lookShows(template, "card");
}
