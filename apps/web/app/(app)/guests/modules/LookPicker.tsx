"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { GUEST_PAGE_TEMPLATES, GUEST_PAPERS, hiddenBlocks, type GuestPageTemplate } from "@union/shared";
import { savePageFields } from "@/lib/guestPageData";
import { useT } from "@/lib/i18n/client";
import { useLookWords } from "../lookWords";

/**
 * Step 1, the page's look: saved as soon as it is picked. Each can be seen
 * first, filled by a fictional couple or with their own content. What a look
 * leaves out is only said once it is picked: before that it means nothing yet.
 */
export function LookPicker({
  weddingId,
  value,
  bespoke,
  onPick,
}: {
  weddingId: string;
  /** The look on file; null while it loads. */
  value: GuestPageTemplate | null;
  /** The page made for this wedding, listed first; null when there is none. */
  bespoke: GuestPageTemplate | null;
  onPick: (look: GuestPageTemplate) => void;
}) {
  const t = useT().guests.modules;
  const words = useLookWords();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const pick = async (template: GuestPageTemplate) => {
    if (!value || template === value) return;
    const before = value;
    onPick(template);
    setState("saving");
    try {
      await savePageFields(weddingId, { template }, "");
      setState("saved");
    } catch (e) {
      console.error("Failed to save the page's look:", e);
      onPick(before);
      setState("error");
    }
  };

  const looks: GuestPageTemplate[] = bespoke ? [bespoke, ...GUEST_PAGE_TEMPLATES] : [...GUEST_PAGE_TEMPLATES];

  return (
    <section aria-labelledby="step-look">
      <h2 id="step-look" className="ds-h2" style={{ marginTop: 0, marginBottom: 6 }}>
        {words.s.stepLook}
      </h2>
      <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>
        {words.s.lookLead}
      </p>
      <div className="ds-group" role="radiogroup" aria-label={t.templateLabel} aria-busy={value === null || undefined}>
        {looks.map((key) => (
          <div key={key} className="ds-look">
            <label className="ds-choice">
              <input
                type="radio"
                name="guest-page-template"
                value={key}
                checked={value === key}
                disabled={value === null || state === "saving"}
                onChange={() => void pick(key)}
              />
              <Image src={`/looks/${key}.webp`} alt="" width={72} height={120} className="ds-look-thumb" unoptimized />
              <span style={{ minWidth: 0 }}>
                <span className="ds-row-title">{t.templates[key].label}</span>
                <span className="ds-row-sub">{t.templates[key].sub}</span>
              </span>
            </label>
            <div className="ds-look-links">
              {/* A page made for them has no fictional couple to show. */}
              {key === bespoke ? null : (
                <Link href={`/guest/preview?template=${key}&sample=1`} className="ds-link" aria-label={`${t.templateSample} · ${t.templates[key].label}`}>
                  {t.templateSample}
                </Link>
              )}
              <Link href={`/guest/preview?template=${key}`} className="ds-link" aria-label={`${t.templateOwn} · ${t.templates[key].label}`}>
                {t.templateOwn}
              </Link>
            </div>
          </div>
        ))}
      </div>
      <div role="status" aria-live="polite">
        {state === "saved" && value ? (
          <p className="ds-ok">
            {t.templateSaved} {words.s.lookHides(words.look(value), words.blocks(hiddenBlocks(value)))}
          </p>
        ) : state === "error" ? (
          <p className="ds-error">{t.templateError}</p>
        ) : null}
      </div>
      <PaperTrial />
    </section>
  );
}

/**
 * The papers on trial for the Faire-part look: each opens the preview printed
 * on it (`?paper=`). Nothing is saved; guests keep the fine grain until one is
 * chosen. Folded: it is not a step.
 */
function PaperTrial() {
  const t = useT().guests.modules;
  const s = useT().guests.setup;
  return (
    <details className="ds-more" style={{ marginTop: 8 }}>
      <summary>{s.papers}</summary>
      <p className="ds-quiet" style={{ margin: "0 2px 10px" }}>
        {t.paperLead}
      </p>
      <div className="ds-group" role="group" aria-label={t.paperLabel}>
        {GUEST_PAPERS.map((key) => (
          <div key={key} className="ds-row is-static">
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="ds-row-title">{t.papers[key].label}</span>
              <span className="ds-row-sub">{t.papers[key].sub}</span>
            </span>
            <Link href={`/guest/preview?template=classic&paper=${key}`} className="ds-link ds-tap" aria-label={`${t.templatePreview} · ${t.papers[key].label}`}>
              {t.templatePreview}
            </Link>
          </div>
        ))}
      </div>
    </details>
  );
}
