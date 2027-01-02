import type { AnsweredRsvpStatus, FormAnswers, RsvpQuestion, RsvpStatus } from "@union/shared";
import { isLocale, type Locale } from "@/lib/i18n";
import { coupleText } from "@/lib/i18n/text";
import { RSVP_DIETARY_QUESTION_ID } from "@/lib/rsvpQuestions";
import type { AddKind } from "../registerCompanion";

/**
 * What Provence's reply card and Union say to each other. The page itself is
 * Margot's, served as it is from public/templates/provence in a frame; pont.js
 * there is the other end, and questions.js asks what is sent here, in the same
 * order as Union's own RSVP.
 */
export type CardReply = {
  status: AnsweredRsvpStatus;
  companions: Record<string, AnsweredRsvpStatus>;
  /** Per person, then per question. */
  answers: Record<string, FormAnswers>;
};
export type CardAddition = { kind: AddKind; firstName: string; lastName: string; force: boolean };

/** `n`, the number of the request, comes back with its outcome. */
export type CardMessage =
  | { kind: "ready" }
  | { kind: "language"; locale: Locale }
  | { kind: "handover"; n: number; status: AnsweredRsvpStatus }
  | { kind: "reply"; n: number; reply: CardReply }
  | { kind: "add"; n: number; person: CardAddition };

const isAnswer = (v: unknown): v is AnsweredRsvpStatus => v === "attending" || v === "declined" || v === "maybe";
const isValue = (v: unknown): v is string | string[] =>
  typeof v === "string" || (Array.isArray(v) && v.every((x) => typeof x === "string"));

/** The entries of an object that hold what they should; the rest is dropped. */
function entries<T>(value: unknown, read: (v: unknown) => T | undefined): Record<string, T> {
  if (typeof value !== "object" || value === null) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, v]) => {
      const kept = read(v);
      return kept === undefined ? [] : [[key, kept]];
    }),
  );
}

/** A message from the page, or null for anything else a window may receive. */
export function readCardMessage(data: unknown): CardMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const m = data as Record<string, unknown>;
  if (m.provence === "pret") return { kind: "ready" };
  if (m.provence === "langue") return typeof m.langue === "string" && isLocale(m.langue) ? { kind: "language", locale: m.langue } : null;
  const n = m.n;
  if (typeof n !== "number") return null;
  if (m.provence === "ajout") {
    const firstName = typeof m.prenom === "string" ? m.prenom.trim() : "";
    if (!firstName || (m.genre !== "partner" && m.genre !== "child")) return null;
    const lastName = typeof m.nom === "string" ? m.nom.trim() : "";
    return { kind: "add", n, person: { kind: m.genre, firstName, lastName, force: m.force === true } };
  }
  if (!isAnswer(m.statut)) return null;
  if (m.provence === "relais") return { kind: "handover", n, status: m.statut };
  if (m.provence !== "reponse") return null;
  return {
    kind: "reply",
    n,
    reply: {
      status: m.statut,
      companions: entries(m.compagnons, (v) => (isAnswer(v) ? v : undefined)),
      answers: entries(m.reponses, (v) => entries(v, (a) => (isValue(a) ? a : undefined))),
    },
  };
}

/** The card holds four choices: a question with more goes through Union's own
 *  form, and the rest of the reply with it. */
export const fitsOnCard = (questions: RsvpQuestion[]) => questions.every((q) => (q.options?.length ?? 0) <= 4);

/** The guest, their household and the couple's questions, as the card reads
 *  them, in the language the page is in. */
export function cardGuest({
  locale,
  guest,
  allowMaybe,
  questions,
  companions,
  canAddPartner,
  canAddKids,
  status,
  companionStatus,
  answers,
}: {
  locale: Locale;
  guest: { id: string; name: string };
  allowMaybe: boolean;
  questions: RsvpQuestion[];
  companions: Array<{ id: string; first_name: string }>;
  canAddPartner: boolean;
  canAddKids: boolean;
  status: RsvpStatus;
  companionStatus: Record<string, RsvpStatus>;
  answers: Record<string, FormAnswers>;
}) {
  return {
    id: guest.id,
    prenom: guest.name,
    peutEtre: allowMaybe,
    /** Not asked of someone who declines. */
    regime: RSVP_DIETARY_QUESTION_ID,
    questions: questions.map((q) => ({
      id: q.id,
      kind: q.kind,
      titre: coupleText(q.title, locale) ?? "",
      requis: q.required,
      options: (q.options ?? []).map((o) => ({ id: o.id, nom: coupleText(o.label, locale) ?? "" })),
    })),
    compagnons: companions.map((c) => ({ id: c.id, prenom: c.first_name })),
    ajout: { partenaire: canAddPartner, enfant: canAddKids },
    statut: isAnswer(status) ? status : null,
    statuts: entries(companionStatus, (v) => (isAnswer(v) ? v : undefined)),
    reponses: answers,
  };
}
