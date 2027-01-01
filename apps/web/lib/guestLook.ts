import { blockDrawing, type GuestPageTemplate } from "@union/shared";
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
 * the group link alike. One that draws a card of its own inside its page takes
 * some of the text, and still has no envelope before it.
 */
export function opensOnInvitationCard(template: GuestPageTemplate): boolean {
  return blockDrawing(template, "card") === "whole";
}
