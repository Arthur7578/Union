"use client";

import { useEffect, useState } from "react";
import { rsvpAnswers, type AnsweredRsvpStatus, type GuestPageTemplate } from "@union/shared";
import { useWelcomeResponses } from "@/components/guest/WelcomeGate";
import { useLocale } from "@/lib/i18n/client";
import { rsvpWording } from "@/lib/i18n/text";
import { rsvpWindowOf } from "@/app/guest/[token]/rsvpWindow";
import type { WeddingPageData, WeddingPageState } from "@/app/guest/[token]/weddingPage";
import { JoinExperience } from "./JoinExperience";

/**
 * The invitation behind the group link (see weddingPage.ts): nobody is known
 * yet, so there is no reply, no household and no form here. Choosing an
 * answer, or asking for one's own invitation, opens the name step over the
 * page; from there the guest goes on in their own space.
 */
export function useVisitorPage({
  code,
  page,
  look,
}: {
  code: string;
  page: WeddingPageData;
  look: GuestPageTemplate;
}): WeddingPageState {
  const { locale } = useLocale();
  // The name step, when it is open, and what they came for.
  const [finding, setFinding] = useState<{ toReply: boolean; answer?: AnsweredRsvpStatus } | null>(null);

  const primaryForm = page.rsvp_form ?? null;
  const rsvpWindow = rsvpWindowOf(primaryForm);
  const live = rsvpWindow === "live";

  // "Respond to the invitation", on the envelope: straight to the name step,
  // once the page has painted behind it.
  const responses = useWelcomeResponses();
  useEffect(() => {
    if (responses === 0 || !live) return;
    const frame = requestAnimationFrame(() => setFinding({ toReply: true }));
    return () => cancelAnimationFrame(frame);
    // Only a new "respond" should open it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [responses]);

  const wording = rsvpWording(primaryForm, locale);
  return {
    audience: "visitor",
    reply: { status: "pending", companions: {} },
    companions: [],
    primaryForm,
    rsvpWindow,
    openRsvp: (_context, answer) => setFinding({ toReply: true, answer }),
    wording,
    allowMaybe: page.wedding.allow_rsvp_maybe === true,
    offered: rsvpAnswers(page.wedding.allow_rsvp_maybe === true, primaryForm?.answer_order),
    replyLine: wording.subtitle,
    otherForms: [],
    overlayOpen: finding !== null,
    overlays: finding ? (
      <JoinExperience
        code={code}
        preview={page.wedding}
        look={look}
        toReply={finding.toReply}
        answer={finding.answer}
        onClose={() => setFinding(null)}
      />
    ) : <></>,
    coupleNames: `${page.wedding.partner_one} & ${page.wedding.partner_two}`,
    guestFirstName: null,
    onFindInvitation: () => setFinding({ toReply: false }),
  };
}
