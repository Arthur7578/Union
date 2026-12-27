"use client";

import { resolveText, stayWords, type GuestPageContent, type StoredText } from "@union/shared";
import { CARTON_ART } from "@/lib/cartonArt";
import { faqIcon } from "@/lib/cartonScene";
import { stayPrice, staysAverage } from "@/lib/stayPrice";
import { formatGuestAddress } from "@/lib/guestAddress";
import { LOCALES } from "@/lib/i18n";
import { useLocale } from "@/lib/i18n/client";
import type { WeddingPageData } from "../weddingPage";
import { LineIcon } from "./drawings";

function useSay() {
  const { locale } = useLocale();
  return (v: StoredText | undefined) => resolveText(v ?? null, locale, LOCALES) || "";
}

/** The couple's word, signed. */
export function WordPart({ text, coupleNames }: { text: string; coupleNames: string }) {
  const { t } = useLocale();
  return (
    <section className="sec" id="s-mot" aria-labelledby="t-mot">
      <h2 className="script" id="t-mot" data-rv="">
        {t.carton.wordTitle}
      </h2>
      <i className="rule" aria-hidden="true" />
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="lead" data-rv="">
          {p}
        </p>
      ))}
      <p className="script sign" data-rv="">
        {coupleNames}
      </p>
    </section>
  );
}

/** How to come, where it is, where to stay. */
export function VenuePart({ invitation, line }: { invitation: WeddingPageData; line: string }) {
  const { t, locale } = useLocale();
  const c = t.carton;
  const wp = t.weddingPage;
  const say = useSay();
  const { wedding } = invitation;
  const page = invitation.guest_page?.page;
  const stays = invitation.guest_page?.stays ?? [];
  const average = staysAverage({ page: page ?? null, stays }, locale, t.stayPrice);
  const venuePhoto = invitation.guest_page?.photos?.venue;
  const venueName = wedding.venue_name || "";
  const address = formatGuestAddress(wedding);
  const facts = page?.venue_facts ?? [];
  const maps = (base: string) => `${base}${encodeURIComponent([venueName, address].filter(Boolean).join(", "))}`;
  const ways = [
    { art: CARTON_ART.train, label: wp.byTrain, text: say(page?.travel_train) },
    { art: CARTON_ART.plane, label: wp.byPlane, text: say(page?.travel_plane) },
    { art: CARTON_ART.drive, label: wp.byCar, text: say(page?.travel_car) },
  ].filter((w) => w.text);
  const shuttle = say(page?.shuttle);
  return (
    <section className="sec" id="s-lieu" aria-labelledby="t-lieu">
      <h2 className="script" id="t-lieu" data-rv="">
        {ways.length ? c.howToCome : c.venueTitle}
      </h2>
      {ways.length > 1 ? (
        <p className="caps" data-rv="">
          {c.waysIntro}
        </p>
      ) : null}
      <i className="rule" aria-hidden="true" />
      {line ? (
        <p className="lead" data-rv="">
          {line}
        </p>
      ) : null}
      {ways.length ? (
        <ul className="ways">
          {ways.map((w) => (
            <li key={w.label} data-rv="">
              <img src={w.art} alt="" loading="lazy" />
              <div>
                <b>{w.label}</b>
                <span>{w.text}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {shuttle ? (
        <div className="boxed" data-rv="" role="note" aria-label={wp.shuttle}>
          {/* A blank line in the couple's text sets two notes apart, as on Margot's card. */}
          {shuttle.split(/\n\s*\n/).map((p, i) => (
            <p key={i}>{p.trim()}</p>
          ))}
        </div>
      ) : null}
      <div className="where" data-rv="">
        {venuePhoto ? <img src={venuePhoto} alt={venueName || c.venueTitle} loading="lazy" /> : null}
        {venueName ? <h3 className="script">{venueName}</h3> : null}
        {address ? (
          <>
            <p>{address}</p>
            <div className="maps">
              <a href={maps("https://maps.apple.com/?q=")} target="_blank" rel="noopener noreferrer">
                {wp.appleMaps}
              </a>
              <a href={maps("https://maps.google.com/?q=")} target="_blank" rel="noopener noreferrer">
                {wp.googleMaps}
              </a>
            </div>
          </>
        ) : (
          <p>{c.addressSoon}</p>
        )}
      </div>
      {facts.length ? (
        <div className="tiles">
          {facts.map((f, i) => (
            <article key={i} data-rv="">
              <h4 className="script">{say(f.title)}</h4>
              {say(f.text) ? <p>{say(f.text)}</p> : null}
            </article>
          ))}
        </div>
      ) : null}
      {stays.length ? (
        <>
          <h3 className="caps sub" data-rv="">
            {c.stays}
          </h3>
          {say(page?.stays_intro) ? (
            <p className="quote quote--note" data-rv="">
              {say(page?.stays_intro)}
            </p>
          ) : null}
          {average ? (
            <p className="quote quote--note" data-rv="">
              {average}
            </p>
          ) : null}
          <ul className="stays">
            {stays.map((s) => (
              <li key={s.id} data-rv="">
                <LineIcon name="bed" />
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
  );
}

/** What to wear: the couple's own palette, painted, and their words. */
export function DressPart({ page }: { page: GuestPageContent["page"] }) {
  const { t } = useLocale();
  const c = t.carton;
  const say = useSay();
  const code = say(page?.dress_code);
  const text = say(page?.dress_text);
  const note = say(page?.dress_note);
  const more = say(page?.dress_more);
  const palette = page?.palette ?? [];
  const looks = page?.dress_looks ?? [];
  return (
    <section className="sec" id="s-tenue" aria-labelledby="t-tenue">
      <h2 className="script big" id="t-tenue" data-rv="">
        {c.dressTitle}
      </h2>
      {code ? (
        <p className="caps" data-rv="">
          {code}
        </p>
      ) : null}
      <i className="rule" aria-hidden="true" />
      {palette.length ? (
        <ul className="palette" aria-label={c.paletteAria} data-rv="">
          {palette.map((sw, i) => (
            <li key={i} style={{ "--dab": `url(${CARTON_ART.dabs[i % CARTON_ART.dabs.length]})`, "--paint": sw.color } as React.CSSProperties}>
              <span className="sr">{say(sw.name) || sw.color}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <img className="dressed" src={CARTON_ART.guests} alt={c.dressAlt} loading="lazy" data-rv="" />
      {text ? (
        <p className="quote" data-rv="">
          {text}
        </p>
      ) : null}
      {note ? (
        <p className="quote quote--note" data-rv="">
          {note}
        </p>
      ) : null}
      {looks.length ? (
        <div className="tiles">
          {looks.map((l, i) => (
            <article key={i} data-rv="">
              <h3 className="script">{say(l.title)}</h3>
              {say(l.text) ? <p>{say(l.text)}</p> : null}
            </article>
          ))}
        </div>
      ) : null}
      {more ? (
        <details className="more" data-rv="">
          <summary>{c.moreIdeas}</summary>
          <p>{more}</p>
        </details>
      ) : null}
    </section>
  );
}

/** The questions, on their arched card. */
export function QuestionsPart({ faq }: { faq: GuestPageContent["faq"] }) {
  const { t } = useLocale();
  const say = useSay();
  return (
    <section className="sec" id="s-faq" aria-labelledby="t-faq">
      <div className="faq">
        <div className="fq-tab">
          <span aria-hidden="true">{t.carton.faqKicker}</span>
          <h2 className="script" id="t-faq">
            {t.carton.faqTitle}
          </h2>
        </div>
        <img className="fq-lav" src={CARTON_ART.lavender} alt="" loading="lazy" />
        {faq.map((f) => (
          <details key={f.id}>
            <summary>
              <LineIcon name={faqIcon(say(f.question))} />
              <span>{say(f.question)}</span>
            </summary>
            <p>{say(f.answer)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
