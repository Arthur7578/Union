"use client";

import { useState } from "react";
import { STAY_PRICE_VISIBILITIES, type LocalizedText, type StayPriceVisibility } from "@union/shared";
import { parsePrice } from "@/lib/stayPrice";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import { saveStaysTexts, type EditablePage, type EditableStay } from "@/lib/guestPageData";
import { EditorCard, LocalizedField, useSave } from "./fields";

/** Dormir: an opening line, what guests read about each place and what they
 *  see of its price. The places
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
  const wrong = stays.find((s) => parsePrice(s.price) === undefined);
  return (
    <EditorCard
      id="pc-stays"
      title={t.staysTitle}
      lead={t.staysLead}
      state={state}
      error={wrong ? t.stayPriceInvalid(wrong.name) : null}
      onSave={() => {
        if (!wrong) void run(() => saveStaysTexts(weddingId, intro, stays, sourceLocale));
      }}
    >
      <LocalizedField label={t.staysIntro} value={intro} locale={locale} onChange={setIntro} placeholder={t.staysIntroPlaceholder} hint={t.emptyHidden} multiline />
      {stays.length ? null : <p style={{ fontSize: 13, color: T.muted }}>{t.noStays}</p>}
      {stays.map((s) => (
        <div key={s.id} role="group" aria-label={s.name}>
          <LocalizedField label={t.stayName(s.name)} value={s.guest_name} locale={locale} onChange={(guest_name) => set(s.id, { guest_name })} placeholder={s.name} ownDefault />
          <LocalizedField label={t.stayText(s.name)} value={s.guest_text} locale={locale} onChange={(guest_text) => set(s.id, { guest_text })} hint={t.stayHint} multiline ownDefault />
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor={`price-${s.id}`}>{t.stayPriceLabel(s.name)}</label>
            <input id={`price-${s.id}`} type="text" inputMode="decimal" value={s.price} onChange={(e) => set(s.id, { price: e.target.value })} />
            <div style={{ fontSize: 12, color: T.faint, marginTop: 6 }}>{t.stayPriceHint}</div>
          </div>
          <div className="field" style={{ marginBottom: 22 }}>
            <label htmlFor={`seen-${s.id}`}>{t.stayPriceSeen(s.name)}</label>
            <select id={`seen-${s.id}`} value={s.priceSeen} onChange={(e) => set(s.id, { priceSeen: e.target.value as StayPriceVisibility })}>
              {STAY_PRICE_VISIBILITIES.map((v) => (
                <option key={v} value={v}>
                  {t.stayPriceSeenOptions[v]}
                </option>
              ))}
            </select>
            {s.priceSeen === "average" ? <div style={{ fontSize: 12, color: T.faint, marginTop: 6 }}>{t.stayPriceAverageHint}</div> : null}
          </div>
        </div>
      ))}
    </EditorCard>
  );
}
