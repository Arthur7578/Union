"use client";

import { useState, useSyncExternalStore } from "react";
import { looksLikeEmail } from "@/lib/emailSuggest";
import { arrivedThroughGroupLink } from "@/lib/groupLinkArrival";
import { useLocale } from "@/lib/i18n/client";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import type { DBInvitation } from "./page";

const noopSubscribe = () => () => {};

/**
 * The email a guest gives when they reply, for a guest the couple has no
 * email for. Required when they came through the group link, so the couple
 * ends up with everyone's address; optional on a personal link, which the
 * couple hands out to guests who'd struggle (older guests, children).
 *
 * The address is saved as given by the guest, unconfirmed. It can't replace
 * one already on file: only the couple can change that. So the RSVP asks for
 * it in two steps (RsvpFlow): the address, then whether it is right, with a
 * fix offered for a likely typo in the domain.
 *
 * Once the guest has given it, the RSVP's thank-you screen says it back, with
 * who to ask if it's wrong: in full on the visit they gave it, masked by the
 * server on later ones (#77).
 */
export function useReplyEmail({
  token,
  emailMissing,
  onFile,
  isDemo,
}: {
  token: string;
  emailMissing: boolean;
  /** What the server says about the email on file (see loadInvitation). */
  onFile?: DBInvitation["guest_email"];
  isDemo: boolean;
}) {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(!emailMissing);
  const [savedEmail, setSavedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // sessionStorage is only readable in the browser: the server render
  // treats the email as optional.
  const required = useSyncExternalStore(
    noopSubscribe,
    () => arrivedThroughGroupLink(token),
    () => false,
  );

  /**
   * Checks what was typed before asking whether it is right: "skip" when
   * there is nothing to save (empty and optional), "confirm" when there is an
   * address to confirm, false when the guest has to fix it first.
   */
  const check = (): "skip" | "confirm" | false => {
    const clean = email.trim();
    if (!clean) {
      if (!required) return "skip";
      setError(t.replyEmail.required);
      return false;
    }
    if (!looksLikeEmail(clean)) {
      setError(t.replyEmail.invalid);
      return false;
    }
    setError(null);
    return "confirm";
  };

  /** Saves the address the guest confirmed. Resolves false when the reply
   *  should wait. */
  const save = async (confirmed: string): Promise<boolean> => {
    if (saved) return true;
    const clean = confirmed.trim();
    if (!looksLikeEmail(clean)) {
      setError(t.replyEmail.invalid);
      return false;
    }
    setError(null);
    if (!isDemo) {
      const { data, error: rpcError } = await getBrowserSupabase().rpc(
        "set_guest_email",
        { p_token: token, p_email: clean },
      );
      const status = (data as { status?: string } | null)?.status;
      if (rpcError || (status !== "ok" && status !== "email_already_set")) {
        setError(status === "invalid_email" ? t.replyEmail.invalid : t.replyEmail.saveError);
        return false;
      }
      // Another address got there first: it is not this one, so don't show
      // this one as on file.
      if (status === "email_already_set") {
        setSaved(true);
        return true;
      }
    }
    setEmail(clean);
    setSavedEmail(clean.toLowerCase());
    setSaved(true);
    return true;
  };

  return {
    /** Whether the RSVP asks for the email. */
    show: !saved,
    /** The email to say back on the thank-you screen: the one the guest just
     *  gave, else the masked one they gave on an earlier visit. Null otherwise. */
    shown: savedEmail ?? (onFile?.given_by_guest ? onFile.hint : null),
    required,
    email,
    setEmail: (value: string) => {
      setEmail(value);
      setError(null);
    },
    error,
    check,
    save,
  };
}

export type ReplyEmail = ReturnType<typeof useReplyEmail>;
