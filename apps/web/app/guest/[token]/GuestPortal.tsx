"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { EMPTY_GUEST_PAGE, weddingDateText } from "@union/shared";
import type { GuestModuleKey, GuestPaper } from "@union/shared";
import { OliveBranch } from "@/components/guest/OliveBranch";
import { useWelcomeContinues } from "@/components/guest/WelcomeGate";
import { formatGuestAddress } from "@/lib/guestAddress";
import { useLocale } from "@/lib/i18n/client";
import { GUEST_DA_VARS } from "@/lib/theme";
import { DressSection } from "./DressSection";
import { FaqSection } from "./FaqSection";
import { PageTopBar } from "./PageTopBar";
import { PaperSwitch } from "./PaperSwitch";
import { ReplyDock } from "./ReplyDock";
import { ReplySection } from "./ReplySection";
import { VenueSection } from "./VenueSection";
import { WeekendSection, calendarMoments } from "./WeekendSection";
import { WordSection } from "./WordSection";
import { TravelSection } from "./TravelSection";
import type { DBInvitation } from "./page";
import { FindInvitation } from "./FindInvitation";
import type { WeddingPageData, WeddingPageState } from "./weddingPage";
import { useActiveSection, useDaysLeft, useInView } from "./pageHooks";
import { shownParts } from "./pageParts";
import { useInvitationPage } from "./useInvitationPage";
import { previewRsvpNote } from "@/lib/rsvpNotes";
import "./GuestPortal.css";
import "./WeddingPage.css";

interface GuestPortalProps {
  token: string;
  invitation: DBInvitation;
  isDemo: boolean;
  /** The couple has no email for this guest: ask for one when they reply. */
  emailMissing?: boolean;
  /** The organiser's "see as a guest" preview: the way out is PreviewBar, a band here holds its notes. */
  preview?: boolean;
  /** The paper on trial and its switch, shown in the preview band (classic design only). */
  paper?: { value: GuestPaper; onChange: (paper: GuestPaper) => void };
}

/** A known guest's space in the classic look. */
export function GuestPortal({ token, invitation, isDemo, emailMissing = false, preview = false, paper }: GuestPortalProps) {
  const state = useInvitationPage({ token, invitation, isDemo, emailMissing });
  const guestFullName = [invitation.guest.first_name, invitation.guest.last_name].filter(Boolean).join(" ");
  return (
    <ClassicView
      invitation={invitation}
      state={state}
      isDemo={isDemo}
      preview={preview}
      paper={paper}
      carpool={<TravelSection guestName={guestFullName} />}
    />
  );
}

/** The classic look, for a known guest or for a visitor of the group link. */
export function ClassicView({
  invitation,
  state,
  isDemo = false,
  preview = false,
  paper,
  carpool,
}: {
  invitation: WeddingPageData;
  state: WeddingPageState;
  /** The carpool board, for a known guest. */
  carpool?: React.ReactNode;
} & Partial<Pick<GuestPortalProps, "isDemo" | "preview" | "paper">>) {
  const { t, locale } = useLocale();
  const hub = t.guestHub;
  const page = t.weddingPage;

  const addressText = formatGuestAddress(invitation.wedding);
  const guestPage = invitation.guest_page ?? EMPTY_GUEST_PAGE;

  // The parts the couple left on and wrote something in; the reply comes
  // last, always.
  const parts = shownParts(invitation, undefined, state.audience);
  type PageSection = GuestModuleKey | "reply";
  const sectionId = (key: PageSection) => `gh-${key}`;

  const {
    reply,
    primaryForm,
    rsvpWindow,
    openRsvp,
    wording,
    allowMaybe,
    replyLine,
    otherForms,
    overlayOpen,
    overlays,
    coupleNames,
    guestFirstName,
    onFindInvitation,
  } = state;
  const { title: rsvpTitle, labelAttending, labelMaybe, labelDeclined } = wording;

  // Counted to the first day: a guest coming for the whole wedding must not
  // read that they have more time than they do.
  const daysLeft = useDaysLeft(invitation.wedding.first_day);
  const { partner_one: partnerOne, partner_two: partnerTwo } = invitation.wedding;
  // The whole range, as on the envelope: "June 11 — 13, 2027".
  const displayDate =
    weddingDateText(invitation.wedding.first_day, invitation.wedding.last_day, locale)?.short ?? null;
  const place = invitation.wedding.venue_name || addressText;

  const scrollTo = (key: PageSection) =>
    document.getElementById(sectionId(key))?.scrollIntoView({ behavior: "smooth", block: "start" });

  const showReply = rsvpWindow !== "hidden" || otherForms.length > 0;
  const sections: PageSection[] = [...parts, ...(showReply ? (["reply"] as const) : [])];
  // A bar of one section is a button that goes nowhere: only show it when
  // there's somewhere else to go.
  const showNav = sections.length > 1;
  const activeSection = useActiveSection(sections.map(sectionId));
  // In the organiser's preview, why the RSVP card offers nothing to press.
  const previewNote = preview ? previewRsvpNote(rsvpWindow, primaryForm, locale, t.guests.modules) : null;
  // "See the rest" on the faire-part: the card grew into this page's paper,
  // so the guest lands on its first part, which rises onto it.
  const welcomeContinues = useWelcomeContinues();
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (!welcomeContinues) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(sectionId(sections[0]))?.scrollIntoView({ block: "start" });
      setArrived(true);
    });
    return () => cancelAnimationFrame(frame);
    // Only a new "see the rest" should move the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [welcomeContinues]);
  // The chip of the section on screen stays in view in the bar.
  // Above the first part, the bar goes back to its start.
  useEffect(() => {
    if (!activeSection) {
      document.querySelector(".wp-chips")?.scrollTo?.({ left: 0 });
      return;
    }
    document
      .querySelector(`.wp-chips [data-section="${activeSection}"]`)
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [activeSection]);
  const [replyRef, replyInView] = useInView<HTMLElement>();
  // Each section is marked once it first comes on screen, so the cotton cards
  // (?paper=cards, GuestPortal.css) can be laid down as the guest scrolls to
  // them; the other papers ignore the mark. Nothing waits on it: without an
  // observer, or with reduced motion, every section is shown as is.
  const mainRef = useRef<HTMLElement>(null);
  const sectionKeys = sections.join();
  // Before the first paint, so a card off screen is never shown and then hidden.
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (!main || typeof IntersectionObserver !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-laid", "");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    main.querySelectorAll(":scope > .gh-section:not([data-laid])").forEach((el) => observer.observe(el));
    main.setAttribute("data-laying", "");
    return () => observer.disconnect();
  }, [sectionKeys]);

  return (
    <div className="gh" style={GUEST_DA_VARS as React.CSSProperties}>
      {/* While a form is open over it, the page behind is out of reach: no
          tabbing into it, nothing read out from it. */}
      <div inert={overlayOpen || undefined} aria-hidden={overlayOpen || undefined}>
        {preview && (paper || previewNote) ? (
          <div className="gh-demo wp-preview">
            {paper ? <PaperSwitch paper={paper.value} onPaper={paper.onChange} /> : null}
            {previewNote ? (
              <p>
                {previewNote}{" "}
                <Link href={primaryForm?.id ? `/guests/forms/${primaryForm.id}` : "/guests/forms"}>
                  {t.guests.modules.replyEditDates}
                </Link>
              </p>
            ) : null}
          </div>
        ) : isDemo && !preview ? (
          <div className="gh-demo">{hub.demo}</div>
        ) : null}

        <PageTopBar partnerOne={partnerOne} partnerTwo={partnerTwo} signOut={state.audience === "guest" && !isDemo} />

        {showNav && (
          <nav className="wp-chips" aria-label={hub.sections}>
            {sections.map((key) => (
              <button
                key={key}
                type="button"
                data-section={sectionId(key)}
                aria-current={activeSection === sectionId(key) ? "true" : undefined}
                onClick={() => scrollTo(key)}
              >
                {page.nav[key]}
              </button>
            ))}
          </nav>
        )}

        <section className="gh-hero">
          <div className="gh-arch">
            <OliveBranch className="gh-branch" />
            {guestFirstName ? <p className="gh-greet">{hub.greeting(guestFirstName)}</p> : null}
            <h1 className="gh-names">
              <span>{partnerOne}</span>
              <span className="gh-amp">&amp;</span>
              <span>{partnerTwo}</span>
            </h1>
            <p className="gh-invite">{hub.inviteLine}</p>
            {displayDate ? <p className="gh-date">{displayDate}</p> : null}
            {place ? <p className="gh-place">{place}</p> : null}
            {/* The countdown belongs to Le mot; without it, it stays here. */}
            {daysLeft && !parts.includes("word") ? <p className="gh-count">{hub.countdown(daysLeft)}</p> : null}
          </div>

          {sections.length ? (
            <button type="button" className="gh-discover" onClick={() => scrollTo(sections[0])}>
              {hub.discover}
              <i aria-hidden="true" />
            </button>
          ) : null}
        </section>

        <main ref={mainRef} className={`gh-main wp-main${arrived ? " is-arriving" : ""}`}>
          {sections.map((key) => (
            <section
              key={key}
              id={sectionId(key)}
              ref={key === "reply" ? replyRef : undefined}
              className="gh-section"
              aria-label={page.nav[key]}
            >
              {/* The sheet a paper can print the section on (?paper=cards); takes no room otherwise. */}
              <span className="gh-paper" aria-hidden="true" />
              {key === "word" && <WordSection content={guestPage} coupleNames={coupleNames} daysLeft={daysLeft} />}
              {key === "weekend" && (
                <WeekendSection
                  content={guestPage}
                  venueName={invitation.wedding.venue_name}
                  calendarName={coupleNames}
                />
              )}
              {key === "venue" && (
                <VenueSection venueName={invitation.wedding.venue_name} addressText={addressText} content={guestPage} />
              )}
              {key === "travel" && carpool}
              {key === "dress" && <DressSection content={guestPage} />}
              {key === "faq" && <FaqSection content={guestPage} />}
              {key === "reply" && (
                <ReplySection
                  window={rsvpWindow}
                  status={reply.status}
                  title={rsvpTitle}
                  summary={replyLine}
                  labels={{ attending: labelAttending, maybe: labelMaybe, declined: labelDeclined }}
                  allowMaybe={allowMaybe}
                  opensAt={primaryForm?.opens_at}
                  closesAt={primaryForm?.closes_at}
                  onAnswer={(answer) => openRsvp("primary", answer)}
                  onEdit={() => openRsvp("primary")}
                  otherForms={otherForms}
                  weekend={
                    parts.includes("weekend")
                      ? calendarMoments(guestPage, locale, invitation.wedding.venue_name)
                      : []
                  }
                  calendarName={coupleNames}
                  coupleNames={coupleNames}
                  onCarpool={parts.includes("travel") ? () => scrollTo("travel") : undefined}
                />
              )}
            </section>
          ))}

          {onFindInvitation ? <FindInvitation className="wp-find" buttonClassName="gh-btn gh-btn--ghost" onFind={onFindInvitation} /> : null}

          <footer className="gh-footer">
            <OliveBranch className="gh-branch" />
            <p className="gh-footer-script">{hub.footer}</p>
            <p className="gh-footer-names">{coupleNames}</p>
            {displayDate ? <p className="gh-place">{displayDate}</p> : null}
          </footer>
        </main>

        <ReplyDock
          window={rsvpWindow}
          status={reply.status}
          closesAt={primaryForm?.closes_at}
          away={replyInView}
          onReply={() => openRsvp("primary")}
        />
      </div>

      {overlays}
    </div>
  );
}
