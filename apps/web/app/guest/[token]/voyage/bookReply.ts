import { RSVP_DIET_ANSWER_ID, mayAttend, textForLocale } from "@union/shared";
import type { AnsweredRsvpStatus, FormAnswers, RsvpQuestion } from "@union/shared";

/**
 * What the voyage's book says to Union, and how it fits the couple's RSVP
 * form. The page itself is Margot's, served as it is from
 * public/templates/voyage in a frame; pont.js there is the other end.
 * The book is written in French only, so are the words matched here.
 */
export type BookReply = {
  /** The request's number, sent back with the outcome. */
  n: number;
  status: AnsweredRsvpStatus;
  companions: Record<string, AnsweredRsvpStatus>;
  arrival: string | null;
  travel: string | null;
  seats: string | null;
  note: string | null;
};

export type BookMessage =
  | { kind: "ready" }
  | { kind: "handover"; n: number; status: AnsweredRsvpStatus }
  | { kind: "reply"; reply: BookReply };

const isAnswer = (v: unknown): v is AnsweredRsvpStatus => v === "attending" || v === "declined" || v === "maybe";
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 1000) : null);

/** A message from the page, or null for anything else a window may receive. */
export function readBookMessage(data: unknown): BookMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const m = data as Record<string, unknown>;
  if (m.voyage === "pret") return { kind: "ready" };
  if (typeof m.n !== "number" || !isAnswer(m.statut)) return null;
  if (m.voyage === "relais") return { kind: "handover", n: m.n, status: m.statut };
  if (m.voyage !== "reponse") return null;
  const companions = Object.fromEntries(
    Object.entries((m.compagnons as Record<string, unknown> | null) ?? {}).filter((e): e is [string, AnsweredRsvpStatus] => isAnswer(e[1])),
  );
  return {
    kind: "reply",
    reply: { n: m.n, status: m.statut, companions, arrival: text(m.arrivee), travel: text(m.trajet), seats: text(m.places), note: text(m.note) },
  };
}

/** The id of the free note every new wedding's form starts with (lib/rsvpQuestions.ts). */
const NOTE_ID = "union-rsvp-note";

/** The book's own choices, by the French title a couple gives the question to
 *  get them as a column of their own rather than in the note. */
const CHOICES = [
  { key: "arrival", title: "Tu nous rejoins quel jour ?", label: "Arrivée" },
  { key: "travel", title: "Comment comptes-tu venir en Provence ?", label: "Trajet" },
  { key: "seats", title: "Aurais-tu une place libre pour un autre invité ?", label: "Place libre" },
] as const;

const plain = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/[\s\u00a0\u202f]+/g, " ").replace(/ ?[?!:.]+ ?$/, "").trim();
const asks = (q: RsvpQuestion, title: string) => plain(textForLocale(q.title, "fr")) === plain(title);
const isText = (q: RsvpQuestion) => q.kind === "short" || q.kind === "comment";

/**
 * Whether the book asks everything this form does. When it doesn't (the couple
 * added a question of their own), Union's own RSVP takes over after the first
 * answer: nothing they ask is skipped. A form with nowhere to write is not
 * the book's either: what the guest writes would be lost.
 */
export function bookCoversForm(questions: RsvpQuestion[]): boolean {
  const known = (q: RsvpQuestion) =>
    (isText(q) && (q.id === RSVP_DIET_ANSWER_ID || q.id === NOTE_ID)) || (!q.required && CHOICES.some((c) => asks(q, c.title)));
  return questions.some((q) => q.id === NOTE_ID && isText(q)) && questions.every(known) && !questions.some((q) => q.required);
}

/**
 * The book's answers as the form keeps them. Its one free line asks for
 * allergies and a word alike: for a guest who may come it goes to the dietary
 * question, where the caterer's list is read from; for one who won't, to the
 * note. A choice with no question of its own is written in the note.
 */
export function bookAnswers(questions: RsvpQuestion[], reply: BookReply): FormAnswers {
  const answers: FormAnswers = {};
  const note: string[] = [];
  for (const choice of CHOICES) {
    const value = reply[choice.key];
    if (!value) continue;
    const question = questions.find((q) => asks(q, choice.title));
    const option = question?.options?.find((o) => plain(textForLocale(o.label, "fr")) === plain(value));
    if (question && isText(question)) answers[question.id] = value;
    else if (question && option) answers[question.id] = question.kind === "multi" ? [option.id] : option.id;
    else note.push(`${choice.label} : ${value}`);
  }
  if (reply.note) {
    const diet = mayAttend(reply.status) && questions.some((q) => q.id === RSVP_DIET_ANSWER_ID);
    if (diet) answers[RSVP_DIET_ANSWER_ID] = reply.note;
    else note.unshift(reply.note);
  }
  if (note.length) answers[NOTE_ID] = note.join("\n");
  return answers;
}
