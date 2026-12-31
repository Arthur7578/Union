import { RSVP_DIET_ANSWER_ID } from "@union/shared";
import type { AnsweredRsvpStatus, RsvpQuestion } from "@union/shared";

/**
 * What the voyage's reply card says to Union, and whether it is enough for
 * this couple's RSVP form. The page itself is Margot's, served as it is from
 * public/templates/voyage in a frame; pont.js there is the other end.
 */
export type CardMessage =
  | { kind: "ready" }
  /** The number of the request comes back with its outcome. */
  | { kind: "handover" | "reply"; n: number; status: AnsweredRsvpStatus };

const isAnswer = (v: unknown): v is AnsweredRsvpStatus => v === "attending" || v === "declined" || v === "maybe";

/** A message from the page, or null for anything else a window may receive. */
export function readCardMessage(data: unknown): CardMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const m = data as Record<string, unknown>;
  if (m.voyage === "pret") return { kind: "ready" };
  if (typeof m.n !== "number" || !isAnswer(m.statut)) return null;
  if (m.voyage === "relais") return { kind: "handover", n: m.n, status: m.statut };
  if (m.voyage === "reponse") return { kind: "reply", n: m.n, status: m.statut };
  return null;
}

/** The two optional questions every new wedding's form starts with
 *  (lib/rsvpQuestions.ts): the card leaves them for later. */
const LEFT_FOR_LATER = [RSVP_DIET_ANSWER_ID, "union-rsvp-note"];

/**
 * Whether a yes or a no is all that is needed now. When the couple requires an
 * answer or added a question of their own, Union's own RSVP takes over after
 * the card: nothing they ask is skipped in silence.
 */
export function cardIsEnough(questions: RsvpQuestion[]): boolean {
  return questions.every((q) => !q.required && LEFT_FOR_LATER.includes(q.id));
}
