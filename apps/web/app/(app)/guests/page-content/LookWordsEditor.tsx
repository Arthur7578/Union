"use client";

import { useState } from "react";
import { LOOK_WORD_GROUPS, lookWords, type GuestPageTemplate, type LookCopy, type LookWord, type LookWordGroup } from "@union/shared";
import { useT } from "@/lib/i18n/client";
import { saveLookWords } from "@/lib/guestPageData";
import { EditorCard, LocalizedField, useSave } from "./fields";

type Common = { weddingId: string; template: GuestPageTemplate; locale: string; sourceLocale: string };

/**
 * The sentences the look says by itself, in the order guests meet them: each
 * field shows the author's words until the couple write their own.
 */
export function LookWordsEditor({ initial, ...common }: Common & { initial: LookCopy }) {
  const words = lookWords(common.template);
  return LOOK_WORD_GROUPS.map((group) => {
    const mine = words.filter((w) => w.group === group);
    return mine.length ? <GroupCard key={group} {...common} group={group} words={mine} initial={initial} /> : null;
  });
}

function GroupCard({ weddingId, template, locale, sourceLocale, group, words, initial }: Common & { group: LookWordGroup; words: LookWord[]; initial: LookCopy }) {
  const t = useT().guests.setup.words;
  const [copy, setCopy] = useState<LookCopy>(() => Object.fromEntries(words.map((w) => [w.key, initial[w.key] ?? {}])));
  const { state, run } = useSave();
  return (
    <EditorCard
      id={`pc-words-${group}`}
      title={t.groups[group].title}
      lead={t.groups[group].lead}
      state={state}
      onSave={() => run(() => saveLookWords(weddingId, template, copy, sourceLocale))}
    >
      {words.map((w) => (
        <LocalizedField
          key={w.key}
          label={t.fields[w.key as keyof typeof t.fields]}
          value={copy[w.key]}
          locale={locale}
          onChange={(next) => setCopy((prev) => ({ ...prev, [w.key]: next }))}
          placeholder={locale === "en" ? w.en : w.fr}
          multiline={w.fr.includes("\n")}
          rows={2}
          maxLength={w.max}
          ownDefault
        />
      ))}
    </EditorCard>
  );
}
