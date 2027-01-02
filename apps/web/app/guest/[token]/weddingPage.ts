import type { useInvitationPage } from "./useInvitationPage";
import type { DBInvitation } from "./page";

/**
 * Two experiences draw the same wedding page, and stay apart:
 *
 * - the **invitation**, behind the group link (`/join/[code]`): anyone holding
 *   the link reads what the couple wrote for their guests. Nobody is known
 *   there, so it carries nothing about anyone and does nothing but lead to
 *   the guest's own space (useVisitorPage);
 * - the **guest's space** (`/guest/[token]`), once we know who they are:
 *   their reply, their household, the couple's forms, the carpool board
 *   (useInvitationPage). What a known guest may do more goes there.
 *
 * The looks (ClassicView, MedallionView, CartonView) only draw: they are
 * given the content and one of these two states.
 */
export type Audience = "visitor" | "guest";

/** What the couple tells their guests, whoever reads it. */
export type WeddingPageData = Pick<DBInvitation, "wedding" | "guest_page" | "rsvp_form">;

/** What a look needs to know of the reader and of their reply. */
export type WeddingPageState = Omit<ReturnType<typeof useInvitationPage>, "guestFirstName" | "audience" | "own"> & {
  audience: Audience;
  /** Null when nobody is known. */
  guestFirstName: string | null;
  /** The way into their own space for a visitor who has already replied, or
   *  can't reply now. Absent once the guest is known. */
  onFindInvitation?: () => void;
};
