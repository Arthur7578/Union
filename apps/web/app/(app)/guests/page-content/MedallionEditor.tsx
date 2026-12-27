"use client";

import { useEffect, useId, useState } from "react";
import { ITEMS_MAX, type LocalizedText } from "@union/shared";
import { T } from "@/lib/theme";
import { CARTON_ART } from "@/lib/cartonArt";
import { MEDALLION_ART } from "@/lib/medallionArt";
import { useT } from "@/lib/i18n/client";
import {
  guestPhotoUrl,
  photoProblem,
  removeGuestPhoto,
  savePageFields,
  uploadGuestPhoto,
  type EditableItem,
  type EditablePage,
  type PhotoKey,
} from "@/lib/guestPageData";
import { EditorCard, ItemBox, LocalizedField, MiniButton, newId, useSave } from "./fields";

type Props = {
  weddingId: string;
  initial: EditablePage;
  locale: string;
  sourceLocale: string;
};

/**
 * What only the medallion and carton templates show: its two photos, a line about the
 * venue, a few facts about it, the looks to wear and more ideas. The texts
 * save with the card's button; a photo saves as soon as it is sent, since it
 * is already in storage by then.
 */
export function MedallionEditor({ weddingId, initial, locale, sourceLocale }: Props) {
  const t = useT().guests.pageContent;
  const [intro, setIntro] = useState<LocalizedText>(initial.venue_intro);
  const [facts, setFacts] = useState<EditableItem[]>(initial.venue_facts);
  const [looks, setLooks] = useState<EditableItem[]>(initial.dress_looks);
  const [more, setMore] = useState<LocalizedText>(initial.dress_more);
  const { state, run } = useSave();

  return (
    <EditorCard
      id="pc-medallion"
      title={t.medallionTitle}
      lead={t.medallionLead}
      state={state}
      onSave={() =>
        run(() =>
          savePageFields(
            weddingId,
            { venue_intro: intro, venue_facts: facts, dress_looks: looks, dress_more: more },
            sourceLocale,
          ),
        )
      }
    >
      <PhotoField
        weddingId={weddingId}
        field="cover_photo"
        label={t.coverPhoto}
        hint={t.coverPhotoHint}
        initial={initial.cover_photo}
        fallback={initial.template === "carton" ? CARTON_ART.cover : MEDALLION_ART.cover}
      />
      <PhotoField
        weddingId={weddingId}
        field="venue_photo"
        label={t.venuePhoto}
        hint={t.venuePhotoHint}
        initial={initial.venue_photo}
        fallback={initial.template === "carton" ? null : MEDALLION_ART.venueRoad}
      />

      <LocalizedField
        label={t.venueIntro}
        value={intro}
        locale={locale}
        onChange={setIntro}
        placeholder={t.venueIntroPlaceholder}
        hint={t.emptyHidden}
        multiline
      />
      <Items
        label={t.venueFacts}
        hint={`${t.venueFactsHint(ITEMS_MAX)} ${t.emptyHidden}`}
        addLabel={t.addFact}
        items={facts}
        onChange={setFacts}
        locale={locale}
      />
      <Items
        label={t.dressLooks}
        hint={`${t.dressLooksHint(ITEMS_MAX)} ${t.emptyHidden}`}
        addLabel={t.addLook}
        items={looks}
        onChange={setLooks}
        locale={locale}
      />
      <LocalizedField label={t.dressMore} value={more} locale={locale} onChange={setMore} hint={t.emptyHidden} multiline />
    </EditorCard>
  );
}

function Items({
  label,
  hint,
  addLabel,
  items,
  onChange,
  locale,
}: {
  label: string;
  hint: string;
  addLabel: string;
  items: EditableItem[];
  onChange: (next: EditableItem[]) => void;
  locale: string;
}) {
  const t = useT().guests.pageContent;
  const set = (i: number, patch: Partial<EditableItem>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  return (
    <div role="group" aria-label={label} style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: T.muted, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 12, color: T.faint, marginBottom: 10 }}>{hint}</div>
      {items.map((it, i) => (
        <ItemBox
          key={i}
          head={
            <>
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                {label} {i + 1}
              </span>
              <MiniButton label={`${t.removeItem} · ${label} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
                ×
              </MiniButton>
            </>
          }
        >
          <LocalizedField label={`${t.itemTitle} · ${label} ${i + 1}`} value={it.title} locale={locale} onChange={(title) => set(i, { title })} />
          <LocalizedField label={`${t.itemText} · ${label} ${i + 1}`} value={it.text} locale={locale} onChange={(text) => set(i, { text })} multiline />
        </ItemBox>
      ))}
      {items.length < ITEMS_MAX ? (
        <MiniButton wide onClick={() => onChange([...items, { title: {}, text: {} }])}>
          {addLabel}
        </MiniButton>
      ) : null}
    </div>
  );
}

function PhotoField({
  weddingId,
  field,
  label,
  hint,
  initial,
  fallback,
}: {
  weddingId: string;
  field: PhotoKey;
  label: string;
  hint: string;
  initial: string | null;
  /** Margot's painting, which guests see while no photo is given; null when
   *  the look then shows no picture at all. */
  fallback: string | null;
}) {
  const t = useT().guests.pageContent;
  const inputId = useId();
  const [path, setPath] = useState<string | null>(initial);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    if (path) guestPhotoUrl(path).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [path]);

  const save = async (next: string | null) => {
    await savePageFields(weddingId, { [field]: next }, "");
    const old = path;
    setPath(next);
    if (!next) setUrl(null);
    if (old && old !== next) await removeGuestPhoto(old).catch(() => undefined);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const why = photoProblem(file);
    if (why) return setProblem(why === "type" ? t.photoType : t.photoSize);
    setProblem(null);
    setBusy(true);
    try {
      const uploaded = await uploadGuestPhoto(weddingId, file, newId());
      await save(uploaded);
    } catch (e) {
      console.error("Failed to send the page photo:", e);
      setProblem(t.photoError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="field" data-saves-itself style={{ marginBottom: 16 }}>
      <label htmlFor={inputId}>{label}</label>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 96, flex: "none" }}>
          <div
            aria-hidden="true"
            data-testid={`${field}-thumb`}
            data-shows={path ? "photo" : fallback ? "default" : "none"}
            style={{
              width: 64,
              height: 84,
              borderRadius: "50%",
              border: `1px solid ${T.line3}`,
              background: path || fallback ? `center / cover no-repeat url("${path ? (url ?? "") : fallback}")` : undefined,
            }}
          />
          <figcaption style={{ fontSize: 11.5, color: T.muted, textAlign: "center", lineHeight: 1.3 }}>
            {path ? t.yourPhoto : fallback ? t.defaultPainting : t.noPhoto}
          </figcaption>
        </figure>
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          aria-describedby={`${inputId}-hint`}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
          style={{ maxWidth: "100%" }}
        />
        {path ? (
          <MiniButton
            label={`${fallback ? t.useDefault : t.removePhoto} · ${label}`}
            onClick={() => void save(null).catch(() => setProblem(t.photoError))}
          >
            {fallback ? t.useDefault : t.removePhoto}
          </MiniButton>
        ) : null}
      </div>
      <div id={`${inputId}-hint`} style={{ fontSize: 12, color: T.faint, marginTop: 6 }}>
        {busy ? t.photoUploading : hint}
      </div>
      {problem ? (
        <div role="alert" style={{ fontSize: 12.5, color: T.accentInk, marginTop: 4 }}>
          {problem}
        </div>
      ) : null}
    </div>
  );
}
