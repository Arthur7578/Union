"use client";

import { dateInFigures, dateInWords, resolveText, type GuestPageMoment, type StoredText } from "@union/shared";
import { CARTON_ART } from "@/lib/cartonArt";
import { cardLineSize, cartonDrawings, venueLines } from "@/lib/cartonScene";
import { LOCALES } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import type { WeddingPageData } from "../weddingPage";
import { cardDate, dayHead, dayInSentence } from "./dates";
import { MomentDrawing } from "./drawings";

export type ProgrammeDay = { date: string; moments: GuestPageMoment[] };

type Props = {
  invitation: WeddingPageData;
  days: ProgrammeDay[];
  /** The couple's line about the venue, when short enough for the opening. */
  venueLine: string;
  coupleNames: string;
  /** The day the page opens on and the card announces (ceremonyDay). */
  cardDay: string | null;
  /** False: the same content, still, one under the other. */
  motion: boolean;
};

/** "Trets, Provence": the town and the area, whichever the guest may see. */
function placeOf(wedding: WeddingPageData["wedding"]) {
  return [...new Set([wedding.address?.city, wedding.address?.area].filter(Boolean))].join(", ");
}

/**
 * The opening: the date, the couple's photo that turns into the invitation
 * card, the venue, then the weekend along the landscape. With motion it is
 * one screen the scroll plays (scenes.ts moves what is marked `data-s`);
 * without, plain sections to read.
 */
export function Opening({ invitation, days, venueLine, coupleNames, cardDay, motion }: Props) {
  const { t, locale } = useLocale();
  const c = t.carton;
  const { wedding } = invitation;
  const figures = dateInFigures(cardDay, locale);
  const words = dateInWords(cardDay, locale);
  const place = placeOf(wedding);
  const venueName = wedding.venue_name || "";
  const photo = invitation.guest_page?.photos?.cover ?? CARTON_ART.cover;
  const weekendTitle = days.length > 1 ? c.weekendTitle : c.dayTitle;

  // No date yet: the page opens on the couple's names.
  const date = (
    <>
      <p className={`o-num${figures ? "" : " script"}`} data-s="num">
        {figures ?? coupleNames}
      </p>
      <div className="o-words" data-s="words">
        {words ? (
          <>
            <p className="script" style={{ "--fs": cardLineSize(words.day, 9.4, 84) } as React.CSSProperties}>
              {words.day}
            </p>
            <p className="caps">{words.year}</p>
          </>
        ) : (
          <p className="caps">{c.dateSoon}</p>
        )}
      </div>
    </>
  );
  const portrait = (
    <div className="o-photo">
      <img src={CARTON_ART.card} alt="" />
      <img className="o-pic" src={photo} alt={coupleNames} />
    </div>
  );
  const card = <Card wedding={wedding} place={place} day={cardDay} />;
  // A venue still unnamed: say so, rather than an empty landscape.
  const venueText = [
    <h2
      key="n"
      className="script"
      data-s="line"
      style={{ "--fs": Math.max(8, cardLineSize(venueName || c.venueSoon, 11, 82)) } as React.CSSProperties}
    >
      {venueName || c.venueSoon}
    </h2>,
    place ? (
      <p key="p" className="caps" data-s="line">
        {place}
      </p>
    ) : null,
    <i key="r" className="rule" data-s="line" aria-hidden="true" />,
    ...venueLines(venueLine).map((l, i) => (
      <p key={i} className="v-line" data-s="line">
        {l}
      </p>
    )),
  ];

  if (!motion) {
    return (
      <>
        <section className="open-still" id="s-date" aria-label={c.chips.invitation}>
          <div className="o-first">{date}</div>
          <div className="o-pair">
            {portrait}
            {card}
          </div>
          <div className="v-text">{venueText}</div>
          <div className="v-land" aria-hidden="true">
            <img src={CARTON_ART.landscape} alt="" />
          </div>
        </section>
        {days.length ? (
          <section className="sec" id="s-weekend" aria-labelledby="t-we">
            <h2 className="script" id="t-we">
              {weekendTitle}
            </h2>
            <ProgrammeList days={days} />
          </section>
        ) : null}
      </>
    );
  }

  return (
    <section className="open" id="s-date" data-moving="" aria-label={c.chips.invitation}>
      {days.length ? <div id="s-weekend" className="anchor" /> : null}
      <div className="stage">
        {date}
        <span className="o-cue" data-s="cue" aria-hidden="true" />
        <div className="o-oval" data-s="oval">
          <div className="o-flip" data-s="flip">
            {portrait}
            {card}
          </div>
        </div>
        <div className="world" data-s="world">
          <div className="v-text" data-s="venue">
            {venueText}
          </div>
          <div className="landbox" data-s="landbox" aria-hidden="true">
            <img className="land" data-s="land" src={CARTON_ART.landscape} alt="" />
          </div>
          {days.length ? (
            <div className="frieze" role="region" aria-label={weekendTitle}>
              <h2 className="script f-head" data-s="head">
                {weekendTitle}
              </h2>
              <div className="track" data-s="track">
                {days.map((d, i) => (
                  <Frieze key={d.date} day={d} index={i} />
                ))}
              </div>
            </div>
          ) : null}
          <img className="car" data-s="car" src={CARTON_ART.car} alt="" />
        </div>
      </div>
    </section>
  );
}

/** One day along the landscape: its heading, then each moment at its place. */
function Frieze({ day, index }: { day: ProgrammeDay; index: number }) {
  const { t, locale } = useLocale();
  const say = (v: StoredText) => resolveText(v, locale, LOCALES) || "";
  const head = dayHead(day.date, locale);
  return (
    <>
      {index ? <i className="f-sep" data-s="sep" aria-hidden="true" /> : null}
      <h3 className="f-day" data-s="day">
        <b>{head.weekday}</b> <em>{head.date}</em>
      </h3>
      {day.moments.map((m) => {
        const drawings = cartonDrawings(m.icon, say(m.title));
        return (
          <div key={m.id} className="f-st" data-s="station" data-day={index} data-wide={drawings.length > 1 ? "1" : undefined}>
            <div className="f-dr">
              {drawings.map((d) => (
                <MomentDrawing key={d} name={d} />
              ))}
            </div>
            <div className="f-tx">
              <span>{m.day_part ? t.weddingPage.dayParts[m.day_part] : m.starts_at ? t.carton.time(m.starts_at) : t.carton.allDay}</span>
              <h4 className={`script${say(m.title).length > 34 ? " long" : ""}`}>{say(m.title)}</h4>
            </div>
          </div>
        );
      })}
    </>
  );
}

/** The programme as a plain list, with each moment's place and detail. */
export function ProgrammeList({ days }: { days: ProgrammeDay[] }) {
  const { t, locale } = useLocale();
  const say = (v: StoredText) => resolveText(v, locale, LOCALES) || "";
  return (
    <div className="plist">
      {days.map((d) => {
        const head = dayHead(d.date, locale);
        return (
          <div key={d.date}>
            <h3 className="caps">
              {head.weekday} {head.date}
            </h3>
            <ul>
              {d.moments.map((m) => (
                <li key={m.id}>
                  <time>{m.day_part ? t.weddingPage.dayParts[m.day_part] : m.starts_at ? t.carton.time(m.starts_at) : ""}</time>
                  <div>
                    <b>{say(m.title)}</b>
                    {say(m.place) ? <span>{say(m.place)}</span> : null}
                    {say(m.note) ? <span>{say(m.note)}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** The oval invitation card, the couple's own words set on Margot's paper. */
function Card({ wedding, place, day }: { wedding: WeddingPageData["wedding"]; place: string; day: string | null }) {
  const { t, locale } = useLocale();
  const c = t.carton;
  const names = [wedding.partner_one ?? "", wedding.partner_two ?? ""];
  const size = Math.min(...names.map((n) => cardLineSize(n, 17)));
  const date = day ? cardDate(day, locale) : null;
  // Festivities before the ceremony: said here, or guests would only come for that day.
  const starts = day && wedding.first_day && wedding.first_day < day ? c.cardStarts(dayInSentence(wedding.first_day, locale)) : null;
  return (
    <div className="o-card" role="group" aria-label={c.cardAria}>
      <img src={CARTON_ART.card} alt="" />
      <div className="oc-body">
        <h1 className="script" style={{ "--fs": size } as React.CSSProperties}>
          <span>{names[0]}</span> <i>&amp;</i> <span>{names[1]}</span>
        </h1>
        <p className="caps">
          {c.invite[0]}
          <br />
          {c.invite[1]}
        </p>
        {date ? (
          <div>
            <p className="oc-date">
              {date.before} <b>{date.day}</b> {date.after}
            </p>
            {starts ? <p className="oc-starts">{starts}</p> : null}
          </div>
        ) : null}
        {wedding.venue_name || place ? (
          <div className="oc-where">
            {wedding.venue_name ? (
              <p className="script" style={{ "--fs": Math.max(5.4, cardLineSize(wedding.venue_name, 8.4, 60)) } as React.CSSProperties}>
                {wedding.venue_name}
              </p>
            ) : null}
            {place ? <p className="caps">{place}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
