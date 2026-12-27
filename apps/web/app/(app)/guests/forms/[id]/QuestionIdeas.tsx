"use client";

import { questionFromIdea, questionIdeas, textForLocale, type RsvpQuestion } from "@union/shared";
import { Chip } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { T } from "@/lib/theme";

/** Questions many couples ask, added in one tap in both languages. One the
 *  form already asks leaves the list; none left, nothing shows. */
export function QuestionIdeas({
  wedding,
  questions,
  locale,
  newId,
  onAdd,
}: {
  wedding: { first_day?: string | null; last_day?: string | null };
  questions: RsvpQuestion[];
  locale: Locale;
  newId: () => string;
  onAdd: (question: RsvpQuestion) => void;
}) {
  const t = useT().forms.builder.asked;
  const ideas = questionIdeas(wedding, questions);
  if (!ideas.length) return null;
  return (
    <div role="group" aria-label={t.ideas} style={{ marginTop: 14 }}>
      <div style={{ fontSize: 12, color: T.faint }}>{t.ideasIntro}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 8 }}>
        {ideas.map((idea) => (
          <button
            key={idea.key}
            type="button"
            onClick={() => onAdd(questionFromIdea(idea, newId))}
            style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
          >
            <Chip style={{ fontSize: 11.5, padding: "6px 11px" }}>{textForLocale(idea.title, locale)}</Chip>
          </button>
        ))}
      </div>
    </div>
  );
}
