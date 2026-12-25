import type { InviteResult } from "./data";
import type { Dictionary } from "./i18n";

export type InviteNotice = { tone: "ok" | "warn"; text: string };

/** What to say once an invite is saved: the row always saves, the mail is the
 *  part that can fail on its own, so say which of the two happened. */
export function inviteNotice(result: Pick<InviteResult, "delivered" | "failure">, email: string, t: Dictionary["plan"]): InviteNotice {
  if (result.delivered) return { tone: "ok", text: t.inviteSent(email) };
  return { tone: "warn", text: result.failure === "rate_limited" ? t.inviteSavedRateLimited : t.inviteSavedNotSent };
}

/** What to say when nothing was saved (the messages of `inviteCollaborator`). */
export function inviteErrorText(err: unknown, t: Dictionary["plan"]): string {
  const message = err instanceof Error ? err.message : "";
  if (message === "Already invited.") return t.inviteDuplicate;
  if (message === "Can't invite yourself.") return t.inviteSelf;
  return t.inviteError;
}
