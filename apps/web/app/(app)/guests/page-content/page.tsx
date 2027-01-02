"use client";

import React, { Fragment, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PAGE_BLOCKS, isPageBlock, lookWords, resolveGuestModules, type PageBlock, type Wedding } from "@union/shared";
import { T } from "@/lib/theme";
import { useWedding } from "@/lib/wedding";
import { useProfile } from "@/lib/profile";
import { fetchForms, fetchRoomBlocks } from "@/lib/data";
import { editableStay, fetchEditableGuestPage, type EditableGuestPage, type EditableStay } from "@/lib/guestPageData";
import { useLocale } from "@/lib/i18n/client";
import { getDictionary, LOCALES, type Locale } from "@/lib/i18n";
import { BackHeader } from "@/components/BackHeader";
import { Loading } from "@/components/ui";
import { InvitationCardLink } from "./InvitationCardLink";
import { FromSettings, type KnownFacts } from "./FromSettings";
import { MomentsEditor } from "./MomentsEditor";
import { DressEditor, TravelEditor, WelcomeEditor } from "./TextEditors";
import { FaqEditor } from "./FaqEditor";
import { StaysEditor } from "./StaysEditor";
import { MedallionEditor } from "./MedallionEditor";
import { LookWordsEditor } from "./LookWordsEditor";
import { CurrentLook, LookNote, PartNav, PartSlot, UnsavedCards, useUnsavedCards } from "./PartNav";
import { useLookWords } from "../lookWords";

/** The parts written on this screen, in the order guests meet them. */
const WRITTEN_HERE = PAGE_BLOCKS.filter((b) => b !== "card" && b !== "travel");

/**
 * The couple's own content for the guest page, part by part. What the app
 * already knows (names, date, venue, address, deadline, stays) is
 * shown with its source instead of being asked again. `?part=` opens a single
 * part, as the guest page's own screen (/guests/modules) does, and leads to the
 * next one; without it, they are all on the page.
 */
export default function GuestPageContentPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

function Content() {
  const { wedding } = useWedding();
  const asked = useSearchParams()?.get("part");
  // The card's text has an editor of its own, and carpooling nothing to write.
  const part = isPageBlock(asked) && asked !== "card" && asked !== "travel" ? asked : asked === "words" ? asked : null;
  if (!wedding)
    return (
      <main className="u-main">
        <Loading />
      </main>
    );
  return <Editor key={`${wedding.id} ${part}`} wedding={wedding} part={part} />;
}

function Editor({ wedding, part }: { wedding: Wedding; part: PageBlock | "words" | null }) {
  const { setWedding } = useWedding();
  const { locale: uiLocale, t: dict } = useLocale();
  const t = dict.guests.pageContent;
  const { profile } = useProfile();
  const sourceLocale = wedding.default_locale || uiLocale;
  const [editing, setEditing] = useState<Locale>(uiLocale);
  const [content, setContent] = useState<EditableGuestPage | null>(null);
  const [stays, setStays] = useState<EditableStay[]>([]);
  const [facts, setFacts] = useState<KnownFacts | null>(null);
  const [loadError, setLoadError] = useState(false);
  const words = useLookWords();
  const { unsaved, mark } = useUnsavedCards();

  useEffect(() => {
    let live = true;
    Promise.all([
      fetchEditableGuestPage(wedding.id, sourceLocale),
      fetchForms(wedding.id).catch(() => []),
      fetchRoomBlocks(wedding.id).catch(() => []),
    ])
      .then(([page, forms, blocks]) => {
        if (!live) return;
        const rsvp = forms.find((f) => f.kind === "rsvp" && f.purpose === "primary");
        setContent(page);
        setStays(blocks.map((b) => editableStay(b, sourceLocale)));
        setFacts({
          rsvpClosesAt: rsvp?.closes_at ?? null,
          rsvpFormHref: rsvp ? `/guests/forms/${rsvp.id}` : "/guests/forms",
          staysCount: blocks.length,
        });
      })
      .catch((e) => {
        console.error("Failed to load guest page content:", e);
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [wedding.id, sourceLocale]);

  const heading = part === "words" ? words.s.words : part ? words.block(part) : null;
  const common = { weddingId: wedding.id, locale: editing, sourceLocale };
  const editors: Partial<Record<PageBlock, React.ReactNode>> =
    content && facts
      ? {
          word: <WelcomeEditor {...common} initial={content.page} />,
          weekend: (
            <MomentsEditor
              {...common}
              initial={content.moments}
              onDaysChange={(days) => setWedding({ ...wedding, ...days })}
              template={content.page.template}
            />
          ),
          venue: (
            <>
              <TravelEditor {...common} initial={content.page} />
              <StaysEditor {...common} initial={content.page} initialStays={stays} />
            </>
          ),
          dress: <DressEditor {...common} initial={content.page} />,
          details: <MedallionEditor {...common} initial={content.page} />,
          faq: (
            <FaqEditor
              {...common}
              wedding={wedding}
              profile={profile ? { full_name: profile.full_name, phone: profile.phone } : null}
              initial={content.faq}
            />
          ),
        }
      : {};

  return (
    <main className="u-main">
      <BackHeader title={heading?.label ?? t.title} subtitle={heading?.sub ?? t.subtitle} fallback="/guests/modules" />

      {loadError ? (
        <div className="error" role="alert">
          {t.loadError}
        </div>
      ) : !content || !facts ? (
        <Loading label={dict.common.loading} />
      ) : (
        <UnsavedCards value={mark}>
          <CurrentLook template={content.page.template} />
          {!part || part === "venue" ? <FromSettings wedding={wedding} facts={facts} locale={uiLocale} /> : null}
          {part === "words" ? null : part ? <LookNote template={content.page.template} block={part} /> : <InvitationCardLink template={content.page.template} />}

          <div
            role="group"
            aria-label={t.writingIn}
            style={{
              position: "sticky",
              top: 8,
              zIndex: 5,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "6px 6px 6px 14px",
              margin: "0 0 14px",
              borderRadius: 999,
              background: T.surface,
              border: `1px solid ${T.line3}`,
            }}
          >
            <span style={{ fontSize: 13, color: T.muted }}>{t.writingIn}</span>
            <span style={{ display: "flex", gap: 4 }}>
              {LOCALES.map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={editing === code}
                  onClick={() => setEditing(code)}
                  style={{
                    minHeight: 40,
                    padding: "0 14px",
                    borderRadius: 999,
                    border: "none",
                    fontWeight: 600,
                    fontSize: 13.5,
                    cursor: "pointer",
                    background: editing === code ? T.accent : "transparent",
                    color: editing === code ? T.white : T.ink2,
                  }}
                >
                  {getDictionary(uiLocale).lang[code]}
                </button>
              ))}
            </span>
          </div>

          {(part === "words" ? [] : part ? [part] : WRITTEN_HERE).map((block) =>
            part ? <Fragment key={block}>{editors[block]}</Fragment> : (
              <PartSlot key={block} template={content.page.template} block={block}>
                {editors[block]}
              </PartSlot>
            ),
          )}
          {!part || part === "words" ? <OwnWords {...common} page={content.page} asked={part === "words"} /> : null}
          {part ? (
            <PartNav block={part === "words" ? null : part} template={content.page.template} modules={resolveGuestModules(wedding.guest_modules)} unsaved={unsaved} />
          ) : null}
        </UnsavedCards>
      )}
    </main>
  );
}

/** The look's own sentences; a look that says none only says so when asked. */
function OwnWords({ page, asked, ...common }: { page: EditableGuestPage["page"]; asked: boolean; weddingId: string; locale: string; sourceLocale: string }) {
  const words = useLookWords();
  if (lookWords(page.template).length) return <LookWordsEditor {...common} template={page.template} initial={page.look_words} />;
  return asked ? <p role="note">{words.s.words.none(words.look(page.template))}</p> : null;
}
