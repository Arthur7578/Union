import {
  EMPTY_GUEST_PAGE,
  enabledGuestModules,
  partHasContent,
  type GuestModuleKey,
  type GuestPageTemplate,
} from "@union/shared";
import { formatGuestAddress } from "@/lib/guestAddress";
import type { Audience, WeddingPageData } from "./weddingPage";

/**
 * The parts of the wedding page a guest sees, in order: the ones the couple
 * left on in Guests › Guest experience, and only those with something in
 * them, so a guest never meets an empty title. The reply is not one of them:
 * it always closes the page. `template` is the look being drawn, when it is
 * not the couple's own choice (a look being tried). The carpool board is a
 * thing guests do, not something the couple tells: a visitor who has not said
 * who they are does not get it.
 */
export function shownParts(
  invitation: Pick<WeddingPageData, "wedding" | "guest_page">,
  template?: GuestPageTemplate,
  audience: Audience = "guest",
): GuestModuleKey[] {
  const guestPage = invitation.guest_page ?? EMPTY_GUEST_PAGE;
  const page = template && guestPage.page ? { ...guestPage.page, template } : guestPage.page;
  const address = formatGuestAddress(invitation.wedding);
  return enabledGuestModules(invitation.wedding.guest_modules).filter((key) =>
    (key !== "travel" || audience === "guest") &&
    partHasContent(key, { ...guestPage, page, venueName: invitation.wedding.venue_name, address }),
  );
}
