"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { canAddChildren, normalizeQuestions } from "@union/shared";
import { arrivedThroughGroupLink } from "@/lib/groupLinkArrival";
import { guestLookVars } from "@/lib/guestLook";
import { DEFAULT_LOCALE } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import { submitGuestRsvp } from "@/lib/submitRsvp";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import type { DBInvitation } from "../page";
import { registerCompanion } from "../registerCompanion";
import { rsvpRespondents } from "../rsvpRespondents";
import { useInvitationPage } from "../useInvitationPage";
import type { WeddingPageData, WeddingPageState } from "../weddingPage";
import { cardGuest, fitsOnCard, readCardMessage, type CardAddition, type CardReply } from "./cardReply";
import { provenceContent } from "./content";
import "./provence.css";

type Props = { token: string; invitation: DBInvitation; isDemo: boolean; emailMissing?: boolean };

type Known = {
  /** The guest and the couple's questions, as the card reads them. */
  card: ReturnType<typeof cardGuest>;
  /** Saves the reply; throws when it could not be saved. */
  save: (reply: CardReply) => Promise<void>;
  /** Adds a partner or a child; answers what the card is told. */
  add: (person: CardAddition) => Promise<Record<string, unknown>>;
};

/**
 * Margot and Arthur's own page, Provence: the car, the invitation in its
 * envelope, the weekend, the drive to the house, and a card in the glove box
 * that takes the reply. Made for one wedding: its drawings are theirs, so it is
 * not offered to others (BESPOKE_PAGE_TEMPLATES). What they write in Union
 * replaces its words where a drawing has room for them (content.ts).
 */
export function ProvencePage({ token, invitation, isDemo, emailMissing = false }: Props) {
  const { locale } = useLocale();
  const state = useInvitationPage({ token, invitation, isDemo, emailMissing });
  const form = invitation.rsvp_form ?? null;
  const questions = normalizeQuestions(form?.questions, DEFAULT_LOCALE);

  const { own, companions, reply, allowMaybe } = state;
  const guest = { id: invitation.guest.id, name: invitation.guest.first_name };

  const card = cardGuest({
    locale,
    guest,
    allowMaybe,
    questions,
    companions,
    canAddPartner: own.canAddPartner,
    canAddKids: own.canAddKids,
    status: reply.status,
    companionStatus: Object.fromEntries(companions.map((c) => [c.id, reply.companions[c.id]?.rsvp_status ?? "pending"])),
    answers: own.answers,
  });

  const save = async ({ status, companions: given, answers }: CardReply) => {
    const statusOf = (id: string) => given[id] ?? "pending";
    const companionsRsvp = Object.fromEntries(companions.map((c) => [c.id, { rsvp_status: statusOf(c.id) }]));
    const asked = rsvpRespondents({ status, guest, companions, statusOf, questions }).filter((r) => r.questions.length > 0);
    if (!isDemo) {
      const supabase = getBrowserSupabase();
      await submitGuestRsvp(
        { submitResponse: (args) => supabase.rpc("submit_rsvp_response", args) },
        {
          token,
          formId: form?.id || null,
          primaryStatus: status,
          allowMaybe,
          companions,
          companionsRsvp,
          responses: form?.id ? asked.map((r) => ({ guestId: r.id, answers: answers[r.id] ?? {} })) : [],
        },
      );
    }
    own.replySaved(form?.id || null, { status, companions: companionsRsvp }, answers);
  };

  const add = async (person: CardAddition) => {
    const added = await registerCompanion({ token, isDemo, ...person });
    if ("candidates" in added) {
      return { candidats: added.candidates.map((c) => [c.first_name, c.last_name].filter(Boolean).join(" ")) };
    }
    own.companionAdded(added.companion, person.kind);
    const child = person.kind === "child";
    const kids = own.kidsRemaining !== null && child ? own.kidsRemaining - 1 : own.kidsRemaining;
    return {
      id: added.companion.id,
      ajout: {
        partenaire: child && own.canAddPartner,
        enfant: canAddChildren({ allowed: invitation.permissions.can_add_kids, remaining: kids }),
      },
    };
  };

  // The card asks all that Union's RSVP asks, but the email a guest of the
  // group link must give, and a question too long for it: there, Union's own
  // form takes over after the first answer.
  const needsRsvpFlow = () => !fitsOnCard(questions) || (emailMissing && arrivedThroughGroupLink(token));

  return <ProvenceView invitation={invitation} state={state} known={{ card, save, add }} needsRsvpFlow={needsRsvpFlow} />;
}

const never = () => true;

/** Provence, for a known guest or for a visitor of the group link, who says who they are before replying. */
export function ProvenceView({
  invitation,
  state,
  known = null,
  needsRsvpFlow = never,
}: {
  invitation: WeddingPageData;
  state: WeddingPageState;
  known?: Known | null;
  needsRsvpFlow?: () => boolean;
}) {
  const { t, locale, setLocale } = useLocale();
  const frame = useRef<HTMLIFrameElement>(null);
  // On the frame itself: the page builds its scenes as it loads, and reads it there.
  const content = useMemo(() => JSON.stringify(provenceContent(invitation, locale)), [invitation, locale]);
  const { rsvpWindow, openRsvp, overlayOpen, overlays, reply } = state;

  const send = useCallback((message: Record<string, unknown>) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  const configure = () => {
    send({
      provence: "config",
      ouvert: rsvpWindow === "live",
      bientot: rsvpWindow === "scheduled",
      relais: needsRsvpFlow(),
      invite: known?.card ?? null,
    });
  };

  // The card waits while Union's own form is open: once it closes, tell it
  // what was saved, or that nothing was.
  const waiting = useRef<{ n: number; reply: typeof reply; opened: boolean } | null>(null);
  const receive = (data: unknown) => {
    const message = readCardMessage(data);
    if (!message) return;
    if (message.kind === "ready") return configure();
    if (message.kind === "language") return setLocale(message.locale);
    if (message.kind === "handover") {
      waiting.current = { n: message.n, reply, opened: false };
      return openRsvp("primary", message.status);
    }
    const answer = (outcome: Record<string, unknown>) => send({ provence: "recu", n: message.n, ...outcome });
    if (!known) return answer({});
    const done = message.kind === "add" ? known.add(message.person) : known.save(message.reply).then(() => ({ statut: message.reply.status }));
    done.then(answer, (e) => {
      console.error("Provence's card could not be served:", e);
      answer({});
    });
  };

  // The latest handlers, for a listener that stays for the page's life.
  const handlers = useRef({ receive, configure });
  useEffect(() => {
    handlers.current = { receive, configure };
  });
  useEffect(() => {
    const w = waiting.current;
    if (!w) return;
    if (overlayOpen) w.opened = true;
    else if (w.opened) {
      waiting.current = null;
      handlers.current.configure();
      send({ provence: "recu", n: w.n, statut: reply !== w.reply && reply.status !== "pending" ? reply.status : null });
    }
  }, [overlayOpen, reply, send]);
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
    <div className="prov">
      {/* Its words are laid out as it loads: another language starts it again. */}
      <iframe
        key={locale}
        ref={frame}
        className="prov-page"
        data-contenu={content}
        data-langue={locale}
        src="/templates/provence/index.html"
        title={t.provence.title}
        allow="autoplay"
        inert={overlayOpen || undefined}
        onLoad={() => handlers.current.configure()}
      />
      <div style={guestLookVars("provence") as React.CSSProperties}>{overlays}</div>
    </div>
  );
}
