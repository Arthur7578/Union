"use client";

import { useCallback, useEffect, useRef } from "react";
import { canAddChildren, canAddPartner, normalizeQuestions } from "@union/shared";
import type { AnsweredRsvpStatus } from "@union/shared";
import { arrivedThroughGroupLink } from "@/lib/groupLinkArrival";
import { guestLookVars } from "@/lib/guestLook";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import { submitGuestRsvp } from "@/lib/submitRsvp";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import type { DBInvitation } from "../page";
import { useInvitationPage } from "../useInvitationPage";
import type { WeddingPageState } from "../weddingPage";
import { cardIsEnough, readCardMessage } from "./cardReply";
import "./voyage.css";

type Props = { token: string; invitation: DBInvitation; isDemo: boolean; emailMissing?: boolean };

type Known = {
  /** What this guest already replied, "pending" when nothing yet. */
  status: string;
  /** Saves the reply; throws when it could not be saved. */
  save: (status: AnsweredRsvpStatus) => Promise<void>;
};

/**
 * Margot and Arthur's own page, the voyage: the car, the invitation in its
 * envelope, the weekend, the drive to the house, and a card in the glove box
 * that takes the reply. Made for one wedding: its words and drawings are theirs, so it
 * reads nothing of what a couple writes in Union, and is not offered to others
 * (BESPOKE_PAGE_TEMPLATES).
 */
export function VoyagePage({ token, invitation, isDemo, emailMissing = false }: Props) {
  const state = useInvitationPage({ token, invitation, isDemo, emailMissing });
  const form = invitation.rsvp_form ?? null;
  const questions = normalizeQuestions(form?.questions, DEFAULT_LOCALE);

  // What was last saved from the card, for a guest who opens it again.
  const saved = useRef<AnsweredRsvpStatus | null>(null);

  const save = async (status: AnsweredRsvpStatus) => {
    if (!isDemo) {
      const supabase = getBrowserSupabase();
      // No answers go with it: those already on file stay as they are.
      await submitGuestRsvp(
        { submitResponse: (args) => supabase.rpc("submit_rsvp_response", args) },
        { token, formId: form?.id ?? null, primaryStatus: status, allowMaybe: state.allowMaybe, companions: [], companionsRsvp: {}, responses: [] },
      );
    }
    saved.current = status;
  };

  // The card asks one person yes or no. Whoever they come with, and whatever
  // else they may do or are asked, goes through Union's own RSVP.
  const needsRsvpFlow = () =>
    !cardIsEnough(questions) ||
    state.companions.length > 0 ||
    canAddPartner({ allowed: invitation.permissions.can_add_partner, hasPartner: false }) ||
    canAddChildren({ allowed: invitation.permissions.can_add_kids, remaining: invitation.permissions.kids_remaining }) ||
    (emailMissing && arrivedThroughGroupLink(token));

  return (
    <VoyageView
      state={state}
      known={{ status: state.reply.status, save }}
      savedReply={saved}
      needsRsvpFlow={needsRsvpFlow}
    />
  );
}

const never = () => true;

/** The voyage, for a known guest or for a visitor of the group link, who says who they are before replying. */
export function VoyageView({
  state,
  known = null,
  savedReply,
  needsRsvpFlow = never,
}: {
  state: WeddingPageState;
  known?: Known | null;
  savedReply?: React.RefObject<AnsweredRsvpStatus | null>;
  needsRsvpFlow?: () => boolean;
}) {
  const { t } = useLocale();
  const frame = useRef<HTMLIFrameElement>(null);
  const { rsvpWindow, openRsvp, overlayOpen, overlays, reply } = state;

  const send = useCallback((message: Record<string, unknown>) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  const configure = () => {
    send({
      voyage: "config",
      ouvert: rsvpWindow === "live",
      bientot: rsvpWindow === "scheduled",
      relais: needsRsvpFlow(),
      reponse: savedReply?.current ?? known?.status ?? null,
    });
  };

  // The card waits while Union's own form is open: once it closes, tell it
  // what was saved, or that nothing was.
  const waiting = useRef<{ n: number; reply: typeof reply; opened: boolean } | null>(null);
  useEffect(() => {
    const w = waiting.current;
    if (!w) return;
    if (overlayOpen) w.opened = true;
    else if (w.opened) {
      waiting.current = null;
      send({ voyage: "recu", n: w.n, statut: reply !== w.reply ? reply.status : null });
    }
  }, [overlayOpen, reply, send]);

  const receive = (data: unknown) => {
    const message = readCardMessage(data);
    if (!message) return;
    if (message.kind === "ready") return configure();
    if (message.kind === "handover") {
      waiting.current = { n: message.n, reply, opened: false };
      return openRsvp("primary", message.status);
    }
    const { n, status } = message;
    const answer = (statut: AnsweredRsvpStatus | null) => send({ voyage: "recu", n, statut });
    if (!known) return answer(null);
    known.save(status).then(
      () => answer(status),
      (e) => {
        console.error("Failed to save the reply from the card:", e);
        answer(null);
      },
    );
  };

  // The latest handlers, for a listener that stays for the page's life.
  const handlers = useRef({ receive, configure });
  useEffect(() => {
    handlers.current = { receive, configure };
  });
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow) handlers.current.receive(e.data);
    };
    window.addEventListener("message", listen);
    // The page may have been ready before this one was.
    handlers.current.configure();
    return () => window.removeEventListener("message", listen);
  }, []);

  return (
    <div className="voy">
      <iframe
        ref={frame}
        className="voy-page"
        src="/templates/voyage/index.html"
        title={t.voyage.title}
        allow="autoplay"
        inert={overlayOpen || undefined}
        onLoad={() => handlers.current.configure()}
      />
      <div style={guestLookVars("voyage") as React.CSSProperties}>{overlays}</div>
    </div>
  );
}
