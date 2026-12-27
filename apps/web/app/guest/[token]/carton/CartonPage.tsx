"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { EMPTY_GUEST_PAGE, groupMomentsByDay, guestLinkPath, resolveText, textForLocale, toLocalizedText, type StoredText } from "@union/shared";
import { ceremonyDay, OPENING_LINE_MAX } from "@/lib/cartonScene";
import { guestLookVars } from "@/lib/guestLook";
import { LOCALES } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import { previewRsvpNote } from "@/lib/rsvpNotes";
import { FindInvitation } from "../FindInvitation";
import type { DBInvitation } from "../page";
import { shownParts } from "../pageParts";
import { useInvitationPage } from "../useInvitationPage";
import type { WeddingPageData, WeddingPageState } from "../weddingPage";
import { footDates } from "./dates";
import { Opening } from "./Opening";
import { ReplyDock, ReplyPart } from "./Reply";
import { REDUCED_MOTION, startCartonScenes } from "./scenes";
import { DressPart, QuestionsPart, VenuePart, WordPart } from "./Sections";
import "./carton.css";

type Props = {
  token: string;
  invitation: DBInvitation;
  isDemo: boolean;
  emailMissing?: boolean;
  preview?: boolean;
};

function subscribeMotion(onChange: () => void) {
  const q = window.matchMedia(REDUCED_MOTION);
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
}

/**
 * The carton template of the wedding page (Margot's card): the date, a photo
 * that turns into the invitation card, the venue over a painted landscape
 * where a car drives through the weekend; then how to come, what to wear, the
 * questions, the reply and the countdown. Same content and the same reply
 * logic as the other templates (useInvitationPage), and every part the couple
 * left empty is simply not there.
 */
export function CartonPage({ token, invitation, isDemo, emailMissing = false, preview = false }: Props) {
  const { t, locale } = useLocale();
  // At the end of the RSVP, whatever the answer: the page doesn't offer the
  // calendar before, so nothing draws the guest away from replying.
  const calendar = invitation.wedding.first_day ? (
    <a className="ctn-cal" href={`${guestLinkPath(token)}/calendar.ics?lang=${locale}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />
      </svg>
      {t.carton.addToCalendar}
    </a>
  ) : null;
  const state = useInvitationPage({ token, invitation, isDemo, emailMissing, afterReply: calendar });
  return <CartonView invitation={invitation} state={state} calendar={calendar} isDemo={isDemo} preview={preview} />;
}

/** The carton look, for a known guest or for a visitor of the group link. */
export function CartonView({
  invitation,
  state,
  calendar = null,
  isDemo = false,
  preview = false,
}: {
  invitation: WeddingPageData;
  state: WeddingPageState;
  /** The guest's own calendar file, once they have replied. */
  calendar?: React.ReactNode;
  isDemo?: boolean;
  preview?: boolean;
}) {
  const { t, locale, setLocale } = useLocale();
  const c = t.carton;
  const say = (v: StoredText | undefined) => resolveText(v ?? null, locale, LOCALES) || "";
  const content = invitation.guest_page ?? EMPTY_GUEST_PAGE;
  const { wedding } = invitation;
  const firstDay = wedding.first_day ?? null;

  const { primaryForm, rsvpWindow, otherForms, overlayOpen, overlays, coupleNames, reply } = state;

  const parts = shownParts(invitation, "carton", state.audience);
  const days = parts.includes("weekend") ? groupMomentsByDay(content.moments) : [];
  // The programme's dates are the wedding's, shown or not.
  const cardDay = ceremonyDay(
    groupMomentsByDay(content.moments).map((d) => ({ date: d.date, moments: d.moments.map((m) => ({ icon: m.icon, title: say(m.title) })) })),
    firstDay,
  );
  // The couple's word is theirs, in the language they wrote it: left empty in
  // the guest's language, the part is not there, rather than in another one.
  const word = textForLocale(toLocalizedText(content.page?.welcome ?? null, wedding.default_locale ?? locale), locale).trim();
  const showWord = parts.includes("word") && Boolean(word);
  const showVenue = parts.includes("venue");
  const showDress = parts.includes("dress");
  const showFaq = parts.includes("faq") && content.faq.length > 0;
  const showReply = rsvpWindow !== "hidden" || otherForms.length > 0;

  // The line about the venue is part of the opening; a long one is read below.
  const line = showVenue ? say(content.page?.venue_intro) : "";
  const inOpening = line.length <= OPENING_LINE_MAX;

  // Motion is the browser's to tell: the server renders the still page, which
  // starts on the same first screen, and the opening takes over from there.
  const motion = useSyncExternalStore(
    subscribeMotion,
    () => !window.matchMedia(REDUCED_MOTION).matches,
    () => null,
  );
  const rootRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (motion === null || !root) return;
    const stop = startCartonScenes(root, { firstDay, reduce: !motion });
    // Interactive from here (the browser tests wait for it).
    root.dataset.ready = "1";
    return stop;
  }, [motion, firstDay, reply.status, locale]);

  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const target = rootRef.current?.querySelector(e.currentTarget.hash);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "start" });
  };
  const chips = [
    ["#s-date", c.chips.invitation, true],
    ["#s-weekend", days.length > 1 ? c.chips.weekend : c.chips.day, days.length > 0],
    ["#s-lieu", c.chips.venue, showVenue],
    ["#s-tenue", c.chips.dress, showDress],
    ["#s-faq", c.chips.questions, showFaq],
    ["#s-reponse", c.chips.reply, showReply],
  ] as const;

  const previewNote = preview ? previewRsvpNote(rsvpWindow, primaryForm, locale, t.guests.modules) : null;
  const dates = footDates(days.map((d) => d.date), firstDay, wedding.last_day ?? null, locale);

  return (
    <div className="ctn" ref={rootRef}>
      <div className="phone" inert={overlayOpen || undefined} aria-hidden={overlayOpen || undefined}>
        <nav className="chips" aria-label={c.sections}>
          {chips.map(([href, label, on]) =>
            on ? (
              <a key={href} href={href} onClick={go}>
                {label}
              </a>
            ) : null,
          )}
        </nav>

        <div className="screen" id="screen">
          {previewNote ? (
            <div className="band" role="note">
              {previewNote}{" "}
              <Link href={primaryForm?.id ? `/guests/forms/${primaryForm.id}` : "/guests/forms"}>{t.guests.modules.replyEditDates}</Link>
            </div>
          ) : isDemo && !preview ? (
            <div className="band">{t.guestHub.demo}</div>
          ) : null}

          <Opening invitation={invitation} days={days} venueLine={inOpening ? line : ""} coupleNames={coupleNames} cardDay={cardDay} motion={motion === true} />

          {showWord ? <WordPart text={word} coupleNames={coupleNames} /> : null}
          {showVenue ? <VenuePart invitation={invitation} line={inOpening ? "" : line} /> : null}
          {showDress ? <DressPart page={content.page} /> : null}
          {showFaq ? <QuestionsPart faq={content.faq} /> : null}
          {showReply ? <ReplyPart state={state} calendar={calendar} /> : null}

          {firstDay ? (
            <section className="sec" id="s-count" aria-label={c.countdownAria}>
              <div className="count" data-rv="">
                <span className="caps">{c.only}</span>
                <div className="cd">
                  {([c.units.days, c.units.hours, c.units.minutes, c.units.seconds] as const).map((unit) => (
                    <div key={unit}>
                      <b data-u="">0</b>
                      <small>{unit}</small>
                    </div>
                  ))}
                </div>
                <em>{c.beforeGlasses}</em>
              </div>
            </section>
          ) : null}

          {state.onFindInvitation ? <FindInvitation className="find" onFind={state.onFindInvitation} /> : null}

          <footer className="foot">
            <p className="script">{coupleNames}</p>
            <p>{[dates, wedding.address?.city].filter(Boolean).join(", ")}</p>
            {LOCALES.filter((l) => l !== locale).map((l) => (
              <button key={l} type="button" lang={l} onClick={() => setLocale(l)}>
                {t.lang[l]}
              </button>
            ))}
          </footer>
        </div>

        <ReplyDock state={state} />
      </div>

      <div style={guestLookVars("carton") as React.CSSProperties}>{overlays}</div>
    </div>
  );
}
