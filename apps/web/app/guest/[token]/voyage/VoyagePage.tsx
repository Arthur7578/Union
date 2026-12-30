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
import { bookAnswers, bookCoversForm, readBookMessage, type BookReply } from "./bookReply";
import "./voyage.css";

type Props = { token: string; invitation: DBInvitation; isDemo: boolean; emailMissing?: boolean };

type Known = {
  companions: Array<{ id: string; first_name: string }>;
  reply: { status: string; companions: Record<string, string> };
  /** Saves the reply; throws when it could not be saved. */
  save: (reply: BookReply) => Promise<void>;
};

/**
 * Margot and Arthur's own page, the voyage: the car, the invitation in its
 * envelope, the weekend, the drive to the house, and a guest book that takes
 * the reply. Made for one wedding: its words and drawings are theirs, so it
 * reads nothing of what a couple writes in Union, and is not offered to others
 * (BESPOKE_PAGE_TEMPLATES).
 */
export function VoyagePage({ token, invitation, isDemo, emailMissing = false }: Props) {
  const state = useInvitationPage({ token, invitation, isDemo, emailMissing });
  const form = invitation.rsvp_form ?? null;
  const questions = normalizeQuestions(form?.questions, DEFAULT_LOCALE);

  // What was last saved from the book, for a guest who opens it again.
  const saved = useRef<Known["reply"] | null>(null);
  const reply = {
    status: state.reply.status,
    companions: Object.fromEntries(state.companions.map((c) => [c.id, state.reply.companions[c.id]?.rsvp_status ?? "pending"])),
  };

  const save = async (book: BookReply) => {
    // Only this household's people, whatever the message names.
    const companionsRsvp = Object.fromEntries(
      state.companions.flatMap((c) => (book.companions[c.id] ? [[c.id, { rsvp_status: book.companions[c.id] }]] : [])),
    );
    if (!isDemo) {
      const supabase = getBrowserSupabase();
      await submitGuestRsvp(
        { submitResponse: (args) => supabase.rpc("submit_rsvp_response", args) },
        {
          token,
          formId: form?.id ?? null,
          primaryStatus: book.status,
          allowMaybe: state.allowMaybe,
          companions: state.companions,
          companionsRsvp,
          responses: form?.id ? [{ guestId: invitation.guest.id, answers: bookAnswers(questions, book) }] : [],
        },
      );
    }
    saved.current = { status: book.status, companions: { ...reply.companions, ...book.companions } };
  };

  // The book asks who comes and one free line. Whatever else this guest may
  // do or is asked goes through Union's own RSVP.
  const needsRsvpFlow = () =>
    !bookCoversForm(questions) ||
    canAddPartner({ allowed: invitation.permissions.can_add_partner, hasPartner: state.companions.some((c) => c.relationship === "partner_of") }) ||
    canAddChildren({ allowed: invitation.permissions.can_add_kids, remaining: invitation.permissions.kids_remaining }) ||
    (emailMissing && arrivedThroughGroupLink(token));

  return (
    <VoyageView
      state={state}
      known={{ companions: state.companions, reply, save }}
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
  savedReply?: React.RefObject<Known["reply"] | null>;
  needsRsvpFlow?: () => boolean;
}) {
  const { t } = useLocale();
  const frame = useRef<HTMLIFrameElement>(null);
  const { rsvpWindow, allowMaybe, openRsvp, overlayOpen, overlays, reply } = state;

  const send = useCallback((message: Record<string, unknown>) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  const configure = () => {
    const last = savedReply?.current ?? known?.reply ?? null;
    send({
      voyage: "config",
      ouvert: rsvpWindow === "live",
      bientot: rsvpWindow === "scheduled",
      peutEtre: allowMaybe,
      relais: needsRsvpFlow(),
      compagnons: (known?.companions ?? []).map((c) => ({ id: c.id, prenom: c.first_name })),
      reponse: last ? { statut: last.status, compagnons: last.companions } : null,
    });
  };

  // The book waits while Union's own form is open: once it closes, tell it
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
    const message = readBookMessage(data);
    if (!message) return;
    if (message.kind === "ready") return configure();
    if (message.kind === "handover") {
      waiting.current = { n: message.n, reply, opened: false };
      return openRsvp("primary", message.status);
    }
    const { n, status } = message.reply;
    const answer = (statut: AnsweredRsvpStatus | null) => send({ voyage: "recu", n, statut });
    if (!known) return answer(null);
    known.save(message.reply).then(
      () => answer(status),
      (e) => {
        console.error("Failed to save the reply from the book:", e);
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
