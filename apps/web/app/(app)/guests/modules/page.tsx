"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  pageProgress,
  partHasContent,
  resolveGuestModules,
  toStoredGuestModules,
  type Form,
  type GuestModuleKey,
  type GuestModules,
  type GuestPageTemplate,
  type PageBlock,
  type Wedding,
} from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { fetchForms, fetchRoomBlocks, formStatus, updateWedding } from "@/lib/data";
import { readFairePartCopy } from "@/lib/fairePart";
import { detailsWritten, fetchEditableGuestPage, type EditableGuestPage } from "@/lib/guestPageData";
import { useLocale } from "@/lib/i18n/client";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { organiserRsvpStatus } from "@/lib/rsvpNotes";
import { Loading } from "@/components/ui";
import { useLookWords } from "../lookWords";
import { partHref } from "../page-content/partHref";
import { LookPicker } from "./LookPicker";
import { PartsList } from "./PartsList";

/**
 * The couple's guest page, from one place and in the order it is made: the
 * look first, since it decides what guests see; then what is in it, part by
 * part; then a read as a guest. A choice is saved as soon as it is made.
 */
export default function GuestPageSetup() {
  const { wedding } = useWedding();
  if (!wedding)
    return (
      <main className="u-main ds">
        <Loading />
      </main>
    );
  return <Setup key={wedding.id} wedding={wedding} />;
}

/** The parts' switches, saved one after the other so the last tap wins. */
function useSwitches(wedding: Wedding, saveError: string) {
  const { setWedding } = useWedding();
  const [modules, setModules] = useState<GuestModules>(() => resolveGuestModules(wedding.guest_modules));
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(modules);
  const onFile = useRef(modules);
  const queue = useRef(Promise.resolve());

  const toggle = (key: GuestModuleKey) => {
    const next = { ...latest.current, [key]: !latest.current[key] };
    latest.current = next;
    setModules(next);
    setError(null);
    queue.current = queue.current.then(async () => {
      try {
        // Only what differs from the defaults is stored, so a part added to
        // the page later starts out on instead of silently missing.
        const updated = await updateWedding(wedding.id, { guest_modules: toStoredGuestModules(next) });
        onFile.current = next;
        setWedding(updated);
      } catch (e) {
        console.error("Failed to save the guest page's parts:", e);
        // A later tap still in the queue carries this one: only the last undoes.
        if (latest.current !== next) return;
        latest.current = onFile.current;
        setModules(onFile.current);
        setError(saveError);
      }
    });
  };
  return { modules, toggle, error };
}

function Setup({ wedding }: { wedding: Wedding }) {
  const { t: dict, locale } = useLocale();
  const t = dict.guests.modules;
  const words = useLookWords();
  const { s } = words;
  const { modules, toggle, error } = useSwitches(wedding, t.saveError);

  // What is written in each part, to tell "ready" from "to write". Unknown
  // while it loads, or if it fails: the switches work without it.
  const [content, setContent] = useState<(EditableGuestPage & { stays: unknown[] }) | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [picked, setPicked] = useState<GuestPageTemplate | null>(null);
  const template = picked ?? content?.page.template ?? null;
  useEffect(() => {
    let live = true;
    Promise.all([fetchEditableGuestPage(wedding.id, wedding.default_locale || locale), fetchRoomBlocks(wedding.id)])
      .then(([page, stays]) => live && setContent({ ...page, stays }))
      .catch((e) => {
        console.error("Failed to load guest page content:", e);
        if (live) setLoadFailed(true);
      });
    return () => {
      live = false;
    };
  }, [wedding.id, wedding.default_locale, locale]);

  // The RSVP's window: guests can only reply while it is open, so a closed or
  // unpublished RSVP is said here, with the way to its dates.
  const [rsvp, setRsvp] = useState<Form | null>(null);
  useEffect(() => {
    let live = true;
    fetchForms(wedding.id)
      .then((forms) => live && setRsvp(forms.find((f) => f.kind === "rsvp" && f.purpose === "primary") ?? null))
      .catch((e) => console.error("Failed to load the RSVP form:", e));
    return () => {
      live = false;
    };
  }, [wedding.id]);
  const rsvpStatus = organiserRsvpStatus(rsvp, rsvp ? formStatus(rsvp) : null, locale, t);

  const written = (block: PageBlock): boolean | null => {
    if (block === "card") return Object.keys(readFairePartCopy(wedding.faire_part_copy)).length > 0;
    if (!content) return null;
    if (block === "details") return detailsWritten(content.page);
    return partHasContent(block, {
      page: { ...content.page, template: template ?? undefined },
      moments: content.moments,
      faq: content.faq,
      stays: content.stays,
      venueName: wedding.venue_name,
      address: wedding.address_city || wedding.address_area,
    });
  };
  const progress = content && template ? pageProgress(template, modules, (b) => written(b) === true) : null;
  const next = progress?.toWrite[0];
  const editReply = rsvpStatus.blocked ? t.replyEditDates : t.edit;

  return (
    <main className="u-main ds">
      <header className="ds-header" style={{ justifyContent: "flex-start" }}>
        <Link href="/guests/invitation" className="ds-back" aria-label={dict.common.back}>
          <ChevronLeft size={18} stroke="currentColor" />
        </Link>
        <div style={{ minWidth: 0 }}>
          <h1 className="ds-h1" style={{ fontSize: 26 }}>
            {t.title}
          </h1>
          <p className="ds-sub" style={{ marginBottom: 0 }}>
            {s.subtitle}
          </p>
        </div>
      </header>

      {loadFailed ? (
        <p className="ds-error" role="alert" style={{ marginBottom: 14 }}>
          {dict.guests.pageContent.loadError}
        </p>
      ) : null}

      <LookPicker weddingId={wedding.id} value={template} bespoke={content?.page.bespoke_template ?? null} onPick={setPicked} />

      <section aria-labelledby="step-content">
        <h2 id="step-content" className="ds-h2" style={{ marginBottom: 6 }}>
          {s.stepContent}
        </h2>
        <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>
          {template ? s.contentLead(words.look(template)) : s.contentLeadPlain}
        </p>
        <PartsList template={template} modules={modules} written={written} onToggle={toggle} />
        {error ? (
          <p className="ds-error" role="alert">
            {error}
          </p>
        ) : null}
        {/* Nothing to count when the look draws none of the parts. */}
        {progress && progress.ready.length + progress.toWrite.length > 0 ? (
          <p className="ds-quiet" data-testid="page-progress" style={{ margin: "12px 2px" }}>
            {s.progress(progress.ready.length, progress.ready.length + progress.toWrite.length, progress.toWrite.length ? words.blocks(progress.toWrite) : "")}
          </p>
        ) : null}
        {next ? (
          <Link href={partHref(next)} className="ds-btn" style={{ width: "100%", whiteSpace: "normal", textAlign: "center" }}>
            {s.continueWith(words.block(next).label)}
          </Link>
        ) : null}
        <Link href="/guests/page-content" className="ds-link ds-tap">
          {s.everything}
        </Link>
      </section>

      <section aria-labelledby="step-check">
        <h2 id="step-check" className="ds-h2" style={{ marginBottom: 6 }}>
          {s.stepCheck}
        </h2>
        <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>
          {s.checkLead}
        </p>
        <Link href="/guest/preview" className={`ds-btn${next ? " is-ghost" : ""}`} style={{ width: "100%", marginBottom: 12 }}>
          {t.previewAsGuest}
        </Link>
        <div className="ds-group">
          <div role="group" aria-label={t.replyTitle} className="ds-page-part">
            <div className="ds-row is-static">
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ds-row-title">{t.replyTitle}</span>
                <span className="ds-row-sub">{t.replySub}</span>
                {rsvpStatus.text ? (
                  <span className={`ds-badge ds-part-state ${rsvpStatus.tone === "on" ? "" : rsvpStatus.tone === "warn" ? "is-warn" : "is-quiet"}`}>
                    {rsvpStatus.text}
                  </span>
                ) : null}
              </span>
              <Link href={rsvp ? `/guests/forms/${rsvp.id}` : "/guests/forms"} className="ds-link ds-tap" aria-label={`${editReply} · ${t.replyTitle}`}>
                {editReply}
              </Link>
            </div>
          </div>
          <Link href="/guests/invitation" className="ds-row" style={{ borderTop: "1px solid var(--ds-line)" }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="ds-row-title">{s.send}</span>
              <span className="ds-row-sub">{s.sendSub}</span>
            </span>
            <span className="ds-chev">
              <ChevronRight stroke="currentColor" />
            </span>
          </Link>
        </div>
      </section>
    </main>
  );
}
