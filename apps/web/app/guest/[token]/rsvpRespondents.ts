import { mayAttend } from "@union/shared";
import type { RsvpQuestion, RsvpStatus } from "@union/shared";
import { RSVP_DIETARY_QUESTION_ID } from "@/lib/rsvpQuestions";

export type RsvpRespondent = { id: string; name: string; questions: RsvpQuestion[] };

/**
 * Everyone the couple's questions are asked of, and which questions: all of
 * them for each person who may come; for a guest who declines, everything but
 * the dietary question, so they can still leave the couple a word.
 */
export function rsvpRespondents({
  status,
  guest,
  companions,
  statusOf,
  questions,
}: {
  status: RsvpStatus;
  guest: { id: string; name: string };
  companions: Array<{ id: string; first_name: string }>;
  statusOf: (companionId: string) => RsvpStatus;
  questions: RsvpQuestion[];
}): RsvpRespondent[] {
  if (status === "pending") return [];
  if (!mayAttend(status)) return [{ ...guest, questions: questions.filter((q) => q.id !== RSVP_DIETARY_QUESTION_ID) }];
  return [
    { ...guest, questions },
    ...companions.filter((c) => mayAttend(statusOf(c.id))).map((c) => ({ id: c.id, name: c.first_name, questions })),
  ];
}
