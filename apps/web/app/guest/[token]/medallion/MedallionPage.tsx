"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  EMPTY_GUEST_PAGE,
  dateInFigures,
  dateInWords,
  groupMomentsByDay,
  momentIcon,
  stampNameSize,
  monogramInitials,
  resolveText,
  stayWords,
  weddingDateText,
  type CalendarMoment,
  type GuestPageMoment,
  type StoredText,
} from "@union/shared";
import { googleCalendarUrl } from "@union/shared";
import { stayPrice, staysAverage } from "@/lib/stayPrice";
import { formatGuestAddress } from "@/lib/guestAddress";
import { firstOfMonth, FORM_TIME_ZONE } from "@/lib/dateLabels";
import { LOCALES, type Locale } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import { previewRsvpNote } from "@/lib/rsvpNotes";
import { GUEST_DA_VARS } from "@/lib/theme";
import { MEDALLION_ART } from "@/lib/medallionArt";
import { useCalendarPicks } from "../CalendarSheet";
import { calendarMoments } from "../WeekendSection";
import { FindInvitation } from "../FindInvitation";
import type { DBInvitation } from "../page";
import { shownParts } from "../pageParts";
import { useInvitationPage } from "../useInvitationPage";
import type { WeddingPageData, WeddingPageState } from "../weddingPage";
import { MEDALLION_DEFS } from "./defs.generated";
import { MOMENT_DRAWINGS } from "./icons.generated";
import { prefersReducedMotion, startMedallionScenes } from "./scenes";
import "./medallion.css";
import "./medallion-app.css";

const ART = {
  medal: MEDALLION_ART.cover,
  venueRoad: MEDALLION_ART.venueRoad,
  venueField: MEDALLION_ART.venueField,
  car: MEDALLION_ART.car,
  stamp: MEDALLION_ART.stamp,
};

/** The road's spacing, in the prototype's own units. */
const ROAD = { start: 300, station: 150, dayGap: 60, tail: 130 };

type Props = {
  token: string;
  invitation: DBInvitation;
  isDemo: boolean;
  emailMissing?: boolean;
  preview?: boolean;
};

const fmt = (locale: Locale, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { timeZone: "UTC", ...o });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Vendredi 11 juin" / "Friday 11 June". */
function dayHead(day: string, locale: Locale) {
  return firstOfMonth(cap(fmt(locale, { weekday: "long", day: "numeric", month: "long" }).format(asDate(day))), locale);
}

/** The invitation card's date, its day in bold: "samedi 12 juin 2027". */
function CardDate({ day, locale }: { day: string; locale: Locale }) {
  const d = asDate(day);
  const weekday = fmt(locale, { weekday: "long" }).format(d);
  const month = fmt(locale, { month: "long" }).format(d);
  const year = d.getUTCFullYear();
  const n = d.getUTCDate();
  return locale === "fr" ? (
    <>
      {weekday} <b>{n === 1 ? "1er" : n}</b> {month} {year}
    </>
  ) : (
    <>
      {cap(weekday)}, {month} <b>{n}</b>, {year}
    </>
  );
}

/** The footer's dates: "11 · 12 · 13 juin 2027" when they share a month. */
function footDates(days: string[], first: string | null, last: string | null, locale: Locale) {
  if (days.length > 1 && days.length <= 4) {
    const ds = days.map(asDate);
    const sameMonth = ds.every((d) => d.getUTCMonth() === ds[0].getUTCMonth() && d.getUTCFullYear() === ds[0].getUTCFullYear());
    if (sameMonth) {
      const month = fmt(locale, { month: "long" }).format(ds[0]);
      const nums = ds.map((d) => d.getUTCDate()).join(" · ");
      return locale === "fr" ? `${nums} ${month} ${ds[0].getUTCFullYear()}` : `${cap(month)} ${nums}, ${ds[0].getUTCFullYear()}`;
    }
  }
  return weddingDateText(first, last, locale)?.short ?? null;
}

type Day = ReturnType<typeof groupMomentsByDay<GuestPageMoment>>[number];

/** The road: each day's head and each moment's station, spaced as in the prototype. */
function roadStations(days: Day[]) {
  const road: { day: string; start: number; stations: { mo: Day["moments"][number]; at: number }[] }[] = [];
  let off = ROAD.start;
  for (const d of days) {
    const start = off;
    const stations = d.moments.map((mo, i) => ({ mo, at: start + i * ROAD.station }));
    off = start + d.moments.length * ROAD.station + ROAD.dayGap;
    road.push({ day: d.date, start, stations });
  }
  return { road, lend: off - ROAD.dayGap + ROAD.tail };
}

function subscribeMotion(onChange: () => void) {
  const q = window.matchMedia("(prefers-reduced-motion: reduce)");
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
}

const Svg = ({ markup, ...rest }: { markup: string } & React.SVGProps<SVGSVGElement>) => (
  <svg {...rest} dangerouslySetInnerHTML={{ __html: markup }} />
);

/**
 * The medallion template of the wedding page (Margot's iteration): the date
 * forms on the paper, turns into the couple's medallion, then into the
 * invitation card; the venue opens in an oval and the car drives along the
 * weekend's road; then the venue, what to wear, the reply on a postcard and
 * the countdown. Same content and the same reply logic as the classic page
 * (useInvitationPage); only the look and the motion change.
 */
export function MedallionPage({ token, invitation, isDemo, emailMissing = false, preview = false }: Props) {
  const state = useInvitationPage({ token, invitation, isDemo, emailMissing });
  return <MedallionView invitation={invitation} state={state} isDemo={isDemo} preview={preview} />;
}

/** The medallion look, for a known guest or for a visitor of the group link. */
export function MedallionView({
  invitation,
  state,
  isDemo = false,
  preview = false,
}: {
  invitation: WeddingPageData;
  state: WeddingPageState;
  isDemo?: boolean;
  preview?: boolean;
}) {
  const { t, locale, setLocale } = useLocale();
  const m = t.medallion;
  const wp = t.weddingPage;
  const say = (v: StoredText) => resolveText(v, locale, LOCALES) || "";
  const content = invitation.guest_page ?? EMPTY_GUEST_PAGE;
  const page = content.page;
  const photos = content.photos ?? { cover: null, venue: null };
  const { wedding } = invitation;

  const { reply, companions, primaryForm, rsvpWindow, openRsvp, wording, allowMaybe, replyLine, otherForms, overlayOpen, overlays, coupleNames, guestFirstName } = state;

  const parts = shownParts(invitation, "medallion", state.audience);
  const showWeekend = parts.includes("weekend") && content.moments.length > 0;
  const showVenue = parts.includes("venue");
  const showDress = parts.includes("dress");
  const showFaq = parts.includes("faq") && content.faq.length > 0;
  const showReply = rsvpWindow !== "hidden" || otherForms.length > 0;

  const days = groupMomentsByDay(content.moments);
  const firstDay = wedding.first_day ?? null;
  const figures = dateInFigures(firstDay, locale);
  const words = dateInWords(firstDay, locale);
  const addressText = formatGuestAddress(wedding);
  const place = [wedding.address?.city || wedding.address?.area, wedding.address?.area && wedding.address?.city ? wedding.address.area : null]
    .filter(Boolean)
    .join(", ");
  const venueName = wedding.venue_name || "";
  const facts = page?.venue_facts ?? [];
  const looks = page?.dress_looks ?? [];
  const [initialA, initialB] = monogramInitials(wedding.partner_one, wedding.partner_two);
  const calMoments: CalendarMoment[] = showWeekend ? calendarMoments(content, locale, venueName) : [];

  const { road, lend } = roadStations(days);

  // Motion is the browser's to tell: the server renders the still page, the
  // weekend road joins it once we know motion is welcome.
  const motion = useSyncExternalStore(subscribeMotion, () => !prefersReducedMotion(), () => null);
  const rootRef = useRef<HTMLDivElement>(null);
  const roadOn = Boolean(motion && showWeekend);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (motion === null || !root) return;
    const stop = startMedallionScenes(root, { firstDay, reduce: !motion });
    // Interactive from here (the browser tests wait for it).
    root.dataset.ready = "1";
    return stop;
  }, [motion, firstDay, reply.status, roadOn]);

  const [calOpen, setCalOpen] = useState(false);
  const smooth = Boolean(motion);
  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const id = e.currentTarget.hash;
    const target = id ? document.querySelector(`.mdl ${id}`) : null;
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  };

  const time = (mo: GuestPageMoment) => (mo.day_part ? wp.dayParts[mo.day_part] : mo.starts_at ? m.time(mo.starts_at) : m.allDay);
  const drawing = (icon: unknown, title: StoredText) => MOMENT_DRAWINGS[momentIcon(icon, say(title))];
  const people = [reply.status, ...companions.map((c) => reply.companions[c.id]?.rsvp_status)].filter((s) => s === "attending").length;
  const live = rsvpWindow === "live";
  // A form's dates are days in Paris. It closes at a day's last second; a second
  // less also names the right day for one saved as the start of the next.
  const formDay = (at: number) =>
    firstOfMonth(fmt(locale, { day: "numeric", month: "long", timeZone: FORM_TIME_ZONE }).format(at), locale);
  const closesAt = primaryForm?.closes_at ? formDay(Date.parse(primaryForm.closes_at) - 1000) : null;
  const opensAt = primaryForm?.opens_at ? formDay(Date.parse(primaryForm.opens_at)) : null;
  const previewNote = preview ? previewRsvpNote(rsvpWindow, primaryForm, locale, t.guests.modules) : null;
  const maps = (base: string) => `${base}${encodeURIComponent([venueName, addressText].filter(Boolean).join(", "))}`;

  const ways = (
    [
      ["pj-train", wp.byTrain, page?.travel_train],
      ["pj-avion", wp.byPlane, page?.travel_plane],
      ["pj-voiture", wp.byCar, page?.travel_car],
    ] as const
  ).filter(([, , text]) => say(text ?? null));

  const weekendSection = showWeekend ? (
    <section className={`sec col${roadOn ? " hw-anchor" : ""}`} id="s-weekend" aria-labelledby="t-we">
      <h2 className="sec-title lbl" id="t-we">
        {m.weekendTitle}
      </h2>
      <p className="sec-sub">{m.weekendLead(days.length)}</p>
      <div className="itin">
        <i className="tl-line" aria-hidden="true">
          <b className="tl-fill" />
        </i>
        {days.map((d) => (
          <div className="day" key={d.date}>
            <div className="day-head">
              <h3>{dayHead(d.date, locale)}</h3>
            </div>
            <ul className="events">
              {d.moments.map((mo) => (
                <li className="ev" key={mo.id}>
                  <time className={mo.starts_at ? undefined : "soft"}>{time(mo)}</time>
                  <div>
                    <h4>{say(mo.title)}</h4>
                    {say(mo.note) || say(mo.place) ? <p>{[say(mo.place), say(mo.note)].filter(Boolean).join(". ")}</p> : null}
                  </div>
                  <span className="tl-node" aria-hidden="true" />
                  <Svg
                    className="tl-ic scene-line"
                    viewBox="0 0 160 130"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.15}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    markup={drawing(mo.icon, mo.title)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {!roadOn ? <CalendarButton label={wp.addToCalendar} onClick={() => setCalOpen(true)} /> : null}
    </section>
  ) : null;

  return (
    <div className="mdl" ref={rootRef}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: MEDALLION_DEFS }} />
      <div className="phone" inert={overlayOpen || undefined} aria-hidden={overlayOpen || undefined}>
        <div className="bar on" id="bar">
          <span className="mono" role="img" aria-label={coupleNames}>
            <span className="mdl-monogram mdl-monogram--mini" aria-hidden="true">
              {initialA}
              <span className="mdl-amp">&amp;</span>
              {initialB}
            </span>
          </span>
          <nav className="chips" aria-label={m.sections}>
            <a href="#s-date" onClick={go}>
              {m.chips.invitation}
            </a>
            {showWeekend ? (
              <a href="#s-weekend" onClick={go}>
                {m.chips.weekend}
              </a>
            ) : null}
            {showVenue ? (
              <a href="#s-lieu" onClick={go}>
                {m.chips.venue}
              </a>
            ) : null}
            {showDress || showFaq ? (
              <a href="#s-tenue" onClick={go}>
                {m.chips.dress}
              </a>
            ) : null}
            {showReply ? (
              <a href="#s-reponse" onClick={go}>
                {m.chips.reply}
              </a>
            ) : null}
          </nav>
        </div>

        <div className="screen" id="screen">
          {previewNote ? (
            <div className="mdl-preview" role="note">
              <p>
                {previewNote}{" "}
                <Link href={primaryForm?.id ? `/guests/forms/${primaryForm.id}` : "/guests/forms"}>
                  {t.guests.modules.replyEditDates}
                </Link>
              </p>
            </div>
          ) : isDemo && !preview ? (
            <div className="mdl-preview">{t.guestHub.demo}</div>
          ) : null}

          {/* 1 · the date, the medallion, the card, the venue and the road */}
          <section className={`intro${roadOn ? " hw-on" : ""}`} id="s-date" aria-label={m.chips.invitation}>
            <div className="in-stage">
              <div className="in-top">
                {figures ? (
                  <h2 className="dp-num" aria-label={figures}>
                    {[...figures].map((ch, i) => (
                      <span key={i} style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                        {ch}
                      </span>
                    ))}
                  </h2>
                ) : null}
              </div>
              <div className="in-medal">
                <i className="in-shadow" />
                <div className="in-rot">
                  <div className="in-flip">
                    <div className="std-oval">
                      <i className="ic-ring r0" />
                      <i className="ic-ring r1" />
                      <i className="ic-ring r2" />
                      <img className="std-oimg" alt={coupleNames} src={photos.cover ?? ART.medal} />
                      <h2 className="std-txt" aria-label={m.saveTheDate.join(" ")}>
                        {m.saveTheDate.map((w, i) => (
                          <span key={w} style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                            {w}
                          </span>
                        ))}
                      </h2>
                    </div>
                    <div className="in-card" aria-label={m.invitationCardAria}>
                      <i className="ic-ring r0" />
                      <i className="ic-ring r1" />
                      <i className="ic-ring r2" />
                      <div className="ic-body">
                        <h3 className="ic-names">
                          <span>{wedding.partner_one}</span>
                          <span className="amp">&amp;</span>
                          <span>{wedding.partner_two}</span>
                        </h3>
                        <i className="ic-sep" />
                        <p className="ic-caps ic-inv">
                          {m.invite[0]}
                          <br />
                          {m.invite[1]}
                        </p>
                        {firstDay ? (
                          <>
                            <i className="ic-sep" />
                            <p className="ic-date">
                              <CardDate day={firstDay} locale={locale} />
                            </p>
                          </>
                        ) : null}
                        {venueName || place ? (
                          <>
                            <i className="ic-sep" />
                            <div className="ic-where">
                              {venueName ? <p className="ic-lieu">{venueName}</p> : null}
                              {place ? <p className="ic-caps ic-pays">{place}</p> : null}
                            </div>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <div className="std-oval dom-face" aria-label={m.venueAria}>
                      <i className="ic-ring r0" />
                      <i className="ic-ring r1" />
                      <i className="ic-ring r2" />
                      <div className="dom-pic">
                        <img alt={venueName || m.venuePictureAlt} src={photos.venue ?? ART.venueRoad} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="in-domt">{venueName ? <h2 className="dm-title" id="t-dom">{venueName}</h2> : null}</div>
              <p className="in-doml">{say(page?.venue_intro ?? null)}</p>
              <div className="in-bot">
                {words ? (
                  <>
                    <p className="dp-script">{words.day}</p>
                    <p className="dp-caps">{words.year}</p>
                  </>
                ) : null}
              </div>
              <span className="dp-cue" aria-hidden="true" />
              {roadOn
                ? road.map((d) => (
                    <div className="uw-dh" key={d.day} data-start={d.start}>
                      {dayHead(d.day, locale)}
                    </div>
                  ))
                : null}
              <div className="hw" aria-label={m.weekendAria} data-lend={lend}>
                {roadOn ? (
                  <>
                    <i className="hw-line" />
                    {road.flatMap((d) =>
                      d.stations.map(({ mo, at }) => (
                        <div className="hw-st" key={mo.id} data-off={at}>
                          <div className="hw-ic">
                            <Svg
                              viewBox="0 0 160 130"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={1.15}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                              markup={drawing(mo.icon, mo.title)}
                            />
                          </div>
                          <span className={`hw-pill${mo.day_part?.includes("_") ? " hw-pill--long" : ""}`}>{time(mo)}</span>
                          <h4 className="hw-lb">{say(mo.title)}</h4>
                        </div>
                      )),
                    )}
                    <div className="hw-cta">
                      <CalendarButton label={wp.addToCalendar} onClick={() => setCalOpen(true)} />
                    </div>
                  </>
                ) : null}
              </div>
              <div className="rt-cam" aria-hidden="true">
                <div className="rt-w1">
                  <Car />
                </div>
                <div className="rt-w2">{roadOn ? <Car /> : null}</div>
              </div>
            </div>
            {roadOn ? weekendSection : null}
          </section>

          {!roadOn ? weekendSection : null}

          {showVenue && facts.length ? (
            <section className="sec col dom" id="s-domaine" aria-label={m.venueAria}>
              <ul className="dm-facts">
                {facts.map((f, i) => (
                  <li key={i}>
                    <b>{say(f.title)}</b>
                    {say(f.text) ? <span>{say(f.text)}</span> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* 4 · the venue */}
          {showVenue ? (
            <section className="sec col" id="s-lieu" aria-labelledby="t-lieu">
              <h2 className="sec-title lbl" id="t-lieu">
                {wp.venueTitle}
              </h2>
              <p className="sec-sub">{m.venueLead}</p>
              <div className="venue-art">
                <div className="lace">
                  <div className="venue-oval">
                    <img alt={venueName || m.venuePictureAlt} src={photos.venue ?? ART.venueField} />
                  </div>
                  {venueName ? <h3>{venueName}</h3> : null}
                  {place ? <p>{place}</p> : null}
                  {addressText ? (
                    <div>
                      <div className="addr">
                        {venueName ? (
                          <>
                            <b>{venueName}</b>
                            <br />
                          </>
                        ) : null}
                        {addressText}
                      </div>
                      <div className="maps">
                        <a href={maps("https://maps.apple.com/?q=")} target="_blank" rel="noopener noreferrer">
                          {wp.appleMaps}
                        </a>
                        <a href={maps("https://maps.google.com/?q=")} target="_blank" rel="noopener noreferrer">
                          {wp.googleMaps}
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="addr">
                      <small style={{ color: "var(--ink-soft)" }}>{m.addressSoon}</small>
                    </div>
                  )}
                </div>
              </div>
              {say(page?.shuttle ?? null) ? (
                <div className="dday">
                  <b>{wp.shuttle}</b>
                  <br />
                  {say(page?.shuttle ?? null)} {wp.shuttleNote}
                </div>
              ) : null}

              {ways.length ? (
                <>
                  <h3 className="h-small">{m.howToCome}</h3>
                  <p className="way-intro">{m.waysIntro}</p>
                  <ul className="ways">
                    {ways.map(([icon, label, text]) => (
                      <li className="way" key={icon}>
                        <span className="ic">
                          <svg viewBox="0 0 48 48" aria-hidden="true">
                            <use href={`#${icon}`} />
                          </svg>
                        </span>
                        <div>
                          <b>{label}</b>
                          <span>{say(text ?? null)}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}

              {content.stays.length ? (
                <>
                  <h3 className="h-small">{m.stays}</h3>
                  {say(page?.stays_intro) ? <p>{say(page?.stays_intro)}</p> : null}
                  {staysAverage(content, locale, t.stayPrice) ? <p>{staysAverage(content, locale, t.stayPrice)}</p> : null}
                  <ul className="ways">
                    {content.stays.map((s) => (
                      <li className="way" key={s.id}>
                        <span className="ic">
                          <svg viewBox="0 0 48 48" aria-hidden="true">
                            <use href="#pj-lit" />
                          </svg>
                        </span>
                        <div>
                          <b>{stayWords(s, locale).name}</b>
                          {stayWords(s, locale).text ? <span>{stayWords(s, locale).text}</span> : null}
                          {stayPrice(s, locale, t.stayPrice) ? <span>{stayPrice(s, locale, t.stayPrice)}</span> : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </section>
          ) : null}

          {/* 5 · what to wear, and the questions */}
          {showDress || showFaq ? (
            <section className="sec col" id="s-tenue" aria-labelledby="t-tenue">
              <h2 className="sec-title lbl" id="t-tenue">
                {showDress ? wp.dressTitle : wp.faqTitle}
              </h2>
              {showDress ? (
                <div className="dc">
                  <h3 className="dc-t">{m.dressCode}</h3>
                  <svg className="dc-orn" aria-hidden="true">
                    <use href="#orn" />
                  </svg>
                  {say(page?.dress_code ?? null) || say(page?.dress_text ?? null) ? (
                    <p className="dc-lead">
                      {[say(page?.dress_code ?? null), say(page?.dress_text ?? null)]
                        .filter(Boolean)
                        .map((s) => s.replace(/[.\s]+$/, ""))
                        .join(". ")}
                      .
                    </p>
                  ) : null}
                  {page?.palette.length ? (
                    <ul className="dc-dabs" aria-label={m.paletteAria}>
                      {page.palette.map((sw) => (
                        <li key={sw.color}>
                          <svg viewBox="0 0 90 90" aria-hidden="true">
                            <circle cx="45" cy="45" r="33" fill={sw.color} filter="url(#dab)" />
                            <circle cx="45" cy="45" r="33" fill="none" stroke="rgba(74,79,58,.18)" strokeWidth="1" filter="url(#dab)" />
                          </svg>
                          {say(sw.name ?? null) ? <span>{say(sw.name ?? null)}</span> : <span className="mdl-sr">{sw.color}</span>}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {say(page?.dress_note ?? null) ? <p className="dc-note">{say(page?.dress_note ?? null)}</p> : null}
                  {looks.length ? (
                    <div className="dc-cols">
                      {looks.map((l, i) => (
                        <article key={i}>
                          <h4>{say(l.title)}</h4>
                          {say(l.text) ? <p>{say(l.text)}</p> : null}
                        </article>
                      ))}
                    </div>
                  ) : null}
                  {say(page?.dress_more ?? null) ? (
                    <details className="dc-more">
                      <summary>{m.moreIdeas}</summary>
                      <p>{say(page?.dress_more ?? null)}</p>
                    </details>
                  ) : null}
                </div>
              ) : null}
              {showFaq ? (
                <div className="faq">
                  {content.faq.map((f) => (
                    <details key={f.id}>
                      <summary>{say(f.question)}</summary>
                      <p>{say(f.answer)}</p>
                    </details>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {/* 6 · the reply, 7 · the thanks */}
          {showReply ? (
            <section className="sec col rsvp-sec" id="s-reponse" aria-labelledby="t-rep">
              <h2 className="sec-title lbl" id="t-rep">
                {reply.status === "pending" ? wp.replyTitle : wp.replyReceived}
              </h2>
              {reply.status === "pending" ? (
                <div className="pc-wrap">
                  <div className="postcard">
                    <div className="pc-head">
                      <div>
                        <p className="pc-title">{m.rsvp}</p>
                        {live ? (
                          <p>
                            {m.pleaseReply}
                            <b>{closesAt ? m.by(closesAt) : m.asap}</b>
                          </p>
                        ) : rsvpWindow === "scheduled" ? (
                          <p>
                            {m.soonTitle}
                            {opensAt ? <b>{m.opensOn(opensAt)}</b> : null}
                          </p>
                        ) : (
                          <p>
                            {m.closedTitle}
                            <b>{m.contactUs}</b>
                          </p>
                        )}
                      </div>
                      <Stamp alt={m.stampAlt} names={[wedding.partner_one ?? "", wedding.partner_two ?? ""]} />
                    </div>
                    {live ? (
                      <>
                        <div className="opts" role="group" aria-label={wp.replyTitle}>
                          <button className="opt" type="button" onClick={() => openRsvp("primary", "attending")}>
                            {wording.labelAttending}
                          </button>
                          {allowMaybe ? (
                            <button className="opt" type="button" onClick={() => openRsvp("primary", "maybe")}>
                              {wording.labelMaybe}
                            </button>
                          ) : null}
                          <button className="opt" type="button" onClick={() => openRsvp("primary", "declined")}>
                            {wording.labelDeclined}
                          </button>
                        </div>
                        <p className="pc-note">{m.editNote}</p>
                      </>
                    ) : rsvpWindow === "closed" ? (
                      <p style={{ margin: "16px 0 0" }}>{wp.closedHelp(coupleNames)}</p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="pc-wrap">
                  <div className="postcard merci">
                    <div className="pc-head">
                      <div>
                        <p className="merci-title">{reply.status === "declined" ? m.missYou : m.thanks(guestFirstName ?? "")}</p>
                        <p>{reply.status === "attending" ? m.thanksYes : reply.status === "maybe" ? m.thanksMaybe : m.thanksNo}</p>
                      </div>
                      <Stamp alt={m.stampAlt} names={[wedding.partner_one ?? "", wedding.partner_two ?? ""]} got={m.stampReceived} />
                    </div>
                    <div className={`summary${reply.status === "declined" ? " no" : ""}`}>{replyLine}</div>
                    {reply.status === "attending" && calMoments.length ? (
                      <div className="row-actions">
                        <button className="cta" type="button" onClick={() => setCalOpen(true)}>
                          {wp.addWeekend}
                        </button>
                      </div>
                    ) : null}
                    {reply.status === "maybe" && live ? (
                      <div className="row-actions">
                        <button className="cta" type="button" onClick={() => openRsvp("primary")}>
                          {m.confirmNow}
                        </button>
                      </div>
                    ) : null}
                    {live ? <p className="next">{reply.status === "attending" ? m.editNote : m.changeAnytime}</p> : null}
                  </div>
                </div>
              )}
              {otherForms.length ? (
                <div className="pc-wrap mdl-forms">
                  <div className="postcard">
                    <p className="pc-title">{m.otherForms}</p>
                    <div className="row-actions">
                      {otherForms.map((f) => (
                        <button key={f.key} className="cta line" type="button" disabled={!f.onOpen} onClick={f.onOpen}>
                          {f.title}
                          {f.meta ? <small>{f.meta}</small> : null}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {firstDay ? (
            <section className="sec col" id="s-count" aria-label={m.countdownAria}>
              <div className="count" aria-live="off">
                <span className="cn">{m.only}</span>
                <div className="cd">
                  <div className="u">
                    <b id="days">0</b>
                    <small>{m.units.days}</small>
                  </div>
                  <em>:</em>
                  <div className="u">
                    <b id="cdH">00</b>
                    <small>{m.units.hours}</small>
                  </div>
                  <em>:</em>
                  <div className="u">
                    <b id="cdM">00</b>
                    <small>{m.units.minutes}</small>
                  </div>
                  <em>:</em>
                  <div className="u">
                    <b id="cdS">00</b>
                    <small>{m.units.seconds}</small>
                  </div>
                </div>
                <span className="cl">{m.beforeGlasses}</span>
              </div>
            </section>
          ) : null}

          <footer className="foot">
            {state.onFindInvitation ? <FindInvitation className="links find" onFind={state.onFindInvitation} /> : null}
            <span className="mdl-monogram" aria-hidden="true">
              {initialA}
              <span className="mdl-amp">&amp;</span>
              {initialB}
            </span>
            <p className="names-s">{coupleNames}</p>
            <p>
              {[footDates(days.map((d) => d.date), firstDay, wedding.last_day ?? null, locale), wedding.address?.city]
                .filter(Boolean)
                .join(", ")}
            </p>
            <div className="links">
              {LOCALES.filter((l) => l !== locale).map((l) => (
                <button key={l} type="button" lang={l} onClick={() => setLocale(l)}>
                  {t.lang[l]}
                </button>
              ))}
            </div>
          </footer>

          <Dock
            window={rsvpWindow}
            status={reply.status}
            people={people}
            onReply={() => openRsvp("primary")}
            onContact={() => document.querySelector(".mdl #s-reponse")?.scrollIntoView({ block: "start" })}
            copy={m}
          />
        </div>

        {calOpen && calMoments.length ? (
          <MedallionCalendar moments={calMoments} calendarName={coupleNames} onClose={() => setCalOpen(false)} />
        ) : null}
      </div>

      <div className="mdl-overlays" style={GUEST_DA_VARS as React.CSSProperties}>
        {overlays}
      </div>
    </div>
  );
}

function Car() {
  return (
    <div className="rt-carx" aria-hidden="true">
      <div className="rt-dust">
        <i />
        <i />
        <i />
        <i />
      </div>
      <img className="rt-car" alt="" src={ART.car} />
    </div>
  );
}

/** The postcard's stamp: Margot's lavender, the couple's names beside it. */
function Stamp({ alt, names, got }: { alt: string; names: [string, string]; got?: string }) {
  return (
    <div className={`stamp-w${got ? " got" : ""}`} data-got={got}>
      <div className="stamp">
        <img src={ART.stamp} alt={alt} />
        <span className="mdl-stamp-names" aria-hidden="true" style={{ fontSize: stampNameSize(names) }}>
          <b>{names[0]}</b>
          <i>&amp;</i>
          <b>{names[1]}</b>
        </span>
      </div>
    </div>
  );
}

function CalendarButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="cta line" type="button" onClick={onClick}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5" />
      </svg>
      {label}
    </button>
  );
}

type Copy = ReturnType<typeof useLocale>["t"]["medallion"];

/** The reply button fixed at the bottom, and the answer once given. */
function Dock({
  window: rsvpWindow,
  status,
  people,
  onReply,
  onContact,
  copy: m,
}: {
  window: ReturnType<typeof useInvitationPage>["rsvpWindow"];
  status: string;
  people: number;
  onReply: () => void;
  onContact: () => void;
  copy: Copy;
}) {
  if (rsvpWindow === "hidden") return null;
  const live = rsvpWindow === "live";
  let body: React.ReactNode;
  if (status === "pending" && live) {
    body = (
      <button className="cta" type="button" onClick={onReply}>
        {m.dockReply}
      </button>
    );
  } else if (status === "pending") {
    body = (
      <div className="status closed">
        <b>{m.dockClosed}</b>
        <button type="button" onClick={onContact}>
          {m.contact}
        </button>
      </div>
    );
  } else {
    const [text, action] =
      status === "attending"
        ? [m.dockYes(people), m.edit]
        : status === "maybe"
          ? [m.dockMaybe, m.confirm]
          : [m.dockNo, m.changeMind];
    body = (
      <div className="status">
        <b>
          {status === "attending" ? (
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M3 8.5 6.5 12 13 4.5" />
            </svg>
          ) : null}
          {text}
        </b>
        {live ? (
          <button type="button" onClick={onReply}>
            {action}
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="dock" id="dock" data-closed={!live && status === "pending" ? "1" : undefined}>
      {body}
    </div>
  );
}

/** "In my calendar", on the medallion's paper. */
function MedallionCalendar({ moments, calendarName, onClose }: { moments: CalendarMoment[]; calendarName: string; onClose: () => void }) {
  const { t, locale } = useLocale();
  const wp = t.weddingPage;
  const { picked, toggle, chosen, sheetRef, downloadIcs } = useCalendarPicks(moments, calendarName, onClose);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const f = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(f);
  }, []);
  const label = (mo: CalendarMoment) =>
    [dayHead(mo.date, locale), mo.dayPart ? wp.dayParts[mo.dayPart] : mo.startsAt ? t.medallion.time(mo.startsAt) : null].filter(Boolean).join(", ");
  return (
    <>
      <div className={`scrim${shown ? " on" : ""}`} onClick={onClose} />
      <div ref={sheetRef} className={`sheet${shown ? " on" : ""}`} role="dialog" aria-modal="true" aria-labelledby="cal-h">
        <div className="grab" />
        <button className="x" type="button" aria-label={wp.close} onClick={onClose}>
          ×
        </button>
        <h3 id="cal-h">{wp.calendarTitle}</h3>
        <p className="sub">{wp.calendarLead}</p>
        <ul className="cal-list">
          {moments.map((mo) => (
            <li key={mo.id}>
              <label>
                <input type="checkbox" checked={picked.has(mo.id)} onChange={(e) => toggle(mo.id, e.target.checked)} />
                <span>
                  {mo.title}
                  <small>{label(mo)}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="row-actions">
          <button className="cta" type="button" disabled={!chosen.length} onClick={downloadIcs}>
            {wp.calendarIcs}
          </button>
          {chosen.length === 1 ? (
            <a className="cta line" href={googleCalendarUrl(chosen[0])} target="_blank" rel="noopener noreferrer">
              {wp.calendarGoogle}
            </a>
          ) : (
            <button className="cta line" type="button" disabled aria-describedby="mdl-cal-note">
              {wp.calendarGoogle}
            </button>
          )}
        </div>
        <p id="mdl-cal-note" className="sub" aria-live="polite">
          {chosen.length === 0 ? wp.calendarNone : chosen.length > 1 ? wp.calendarGoogleOne : ""}
        </p>
      </div>
    </>
  );
}

