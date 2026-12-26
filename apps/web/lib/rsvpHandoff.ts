import type { AnsweredRsvpStatus } from "@union/shared";

/**
 * "Respond to the invitation" means answering it: the guest who chooses it
 * on the faire-part (or reaches their invitation through the group link)
 * goes straight into the RSVP, not to the hub with a second button to press.
 *
 * A one-shot flag for this tab, set where the guest chose to respond and
 * taken by the hub when it opens. Taking it clears it, so a reload or a
 * later visit lands on the hub as usual. It carries the answer already given
 * on the group link's page, when there is one.
 */

const key = (token: string) => `union.rsvpHandoff.${token}`;

export function markRsvpHandoff(token: string, answer?: AnsweredRsvpStatus): void {
  try {
    window.sessionStorage.setItem(key(token), answer ?? "1");
  } catch {
    // Storage blocked: the guest lands on the hub and its reply button.
  }
}

const ANSWERS: readonly AnsweredRsvpStatus[] = ["attending", "maybe", "declined"];

/** Whether the guest has just chosen to respond (their answer, if they gave
 *  it already); clears the flag. */
export function takeRsvpHandoff(token: string): boolean | AnsweredRsvpStatus {
  try {
    const value = window.sessionStorage.getItem(key(token));
    if (value === null) return false;
    window.sessionStorage.removeItem(key(token));
    return ANSWERS.find((a) => a === value) ?? value === "1";
  } catch {
    return false;
  }
}
