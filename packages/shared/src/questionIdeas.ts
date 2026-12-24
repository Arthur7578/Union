import type { LocalizedText } from "./localized";
import type { RsvpQuestion } from "./questions";

/**
 * Questions many couples ask, ready to add to a form in one tap: already
 * written in both languages, then edited like any other. Nothing depends on
 * them: a wedding that asks none of them has a shorter reply, that's all.
 */
export type QuestionIdea = {
  key: "days" | "transport" | "sleeping" | "diet" | "song" | "note";
  kind: RsvpQuestion["kind"];
  title: LocalizedText;
  options?: LocalizedText[];
};

const IDEAS: QuestionIdea[] = [
  {
    key: "transport",
    kind: "single",
    title: { fr: "Comment venez-vous ?", en: "How are you coming?" },
    options: [
      { fr: "En voiture", en: "By car" },
      { fr: "En train", en: "By train" },
      { fr: "En avion", en: "By plane" },
      { fr: "Je ne sais pas encore", en: "I don't know yet" },
    ],
  },
  {
    key: "sleeping",
    kind: "single",
    title: { fr: "Où dormez-vous ?", en: "Where are you staying?" },
    options: [
      { fr: "J’ai déjà un logement", en: "I have a place to stay" },
      { fr: "Je cherche encore", en: "I'm still looking" },
      { fr: "Je rentre le soir même", en: "I'm going home the same night" },
    ],
  },
  { key: "diet", kind: "short", title: { fr: "Une allergie ou un régime particulier ?", en: "Any allergy or special diet?" } },
  { key: "song", kind: "short", title: { fr: "La chanson qui vous fera danser ?", en: "Which song will get you dancing?" } },
  { key: "note", kind: "comment", title: { fr: "Un petit mot pour nous ?", en: "A word for us?" } },
];

/** One option per day of the wedding, first to last; none for a single day. */
function dayOptions(first: string | null, last: string | null): LocalizedText[] {
  if (!first || !last || last <= first) return [];
  const label = (d: Date, tag: string) => {
    const text = new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d);
    return text.charAt(0).toUpperCase() + text.slice(1);
  };
  const out: LocalizedText[] = [];
  const end = new Date(`${last}T00:00:00Z`).getTime();
  // A wedding lasts days, not months: a mistyped last day must not make a hundred options.
  for (let t = new Date(`${first}T00:00:00Z`).getTime(); t <= end && out.length < 7; t += 86_400_000) {
    out.push({ fr: label(new Date(t), "fr-FR"), en: label(new Date(t), "en-US") });
  }
  return out;
}

const same = (a: LocalizedText, b: LocalizedText) =>
  Object.entries(a).some(([k, v]) => Boolean(v) && b[k as keyof LocalizedText] === v);

/** The ideas for this wedding that the form doesn't already ask. */
export function questionIdeas(
  wedding: { first_day?: string | null; last_day?: string | null },
  asked: Pick<RsvpQuestion, "title">[],
): QuestionIdea[] {
  const days = dayOptions(wedding.first_day ?? null, wedding.last_day ?? null);
  const all: QuestionIdea[] = days.length
    ? [{ key: "days", kind: "multi", title: { fr: "Quels jours serez-vous là ?", en: "Which days will you be there?" }, options: days }, ...IDEAS]
    : IDEAS;
  return all.filter((idea) => !asked.some((q) => same(idea.title, q.title)));
}

/** The idea as a question of the form. Never required: the couple decides. */
export function questionFromIdea(idea: QuestionIdea, newId: () => string): RsvpQuestion {
  return {
    id: newId(),
    kind: idea.kind,
    title: { ...idea.title },
    required: false,
    options: idea.options?.map((label) => ({ id: newId(), label: { ...label } })),
  };
}
