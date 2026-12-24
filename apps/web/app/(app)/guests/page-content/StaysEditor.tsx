"use client";

import { useState } from "react";
import type { LocalizedText } from "@union/shared";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import { saveStaysTexts, type EditablePage, type EditableStay } from "@/lib/guestPageData";
import { EditorCard, LocalizedField, useSave } from "./fields";

/** Dormir: an opening line, and what guests read about each place. The places
 *  themselves are kept in Stays. */
export function StaysEditor({
  weddingId,
  initial,
  initialStays,
  locale,
  sourceLocale,
}: {
  weddingId: string;
  initial: EditablePage;
  initialStays: EditableStay[];
  locale: string;
  sourceLocale: string;
}) {
  const t = useT().guests.pageContent;
  const [intro, setIntro] = useState<LocalizedText>(initial.stays_intro);
  const [stays, setStays] = useState<EditableStay[]>(initialStays);
  const { state, run } = useSave();
  const set = (id: string, patch: Partial<EditableStay>) => setStays((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  return (
    <EditorCard
      id="pc-stays"
      title={t.staysTitle}
      lead={t.staysLead}
      state={state}
      onSave={() => run(() => saveStaysTexts(weddingId, intro, stays, sourceLocale))}
    >
      <LocalizedField label={t.staysIntro} value={intro} locale={locale} onChange={setIntro} placeholder={t.staysIntroPlaceholder} hint={t.emptyHidden} multiline />
      {stays.length ? null : <p style={{ fontSize: 13, color: T.muted }}>{t.noStays}</p>}
      {stays.map((s) => (
        <div key={s.id} role="group" aria-label={s.name}>
          <LocalizedField label={t.stayName(s.name)} value={s.guest_name} locale={locale} onChange={(guest_name) => set(s.id, { guest_name })} placeholder={s.name} />
          <LocalizedField label={t.stayText(s.name)} value={s.guest_text} locale={locale} onChange={(guest_text) => set(s.id, { guest_text })} hint={t.stayHint} multiline />
        </div>
      ))}
    </EditorCard>
  );
}
