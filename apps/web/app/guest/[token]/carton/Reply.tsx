"use client";

import { CARTON_ART } from "@/lib/cartonArt";
import { closingDay, shortDate } from "@/lib/dateLabels";
import { useLocale } from "@/lib/i18n/client";
import type { useInvitationPage } from "../useInvitationPage";

type State = ReturnType<typeof useInvitationPage>;

/**
 * The reply, on its notched card. It only asks what every wedding asks; the
 * couple's own questions follow in the RSVP itself (RsvpFlow), and their
 * other forms are listed under a yes or a maybe. None of them: nothing shows.
 */
export function ReplyPart({ state, calendar }: { state: State; calendar: React.ReactNode }) {
  const { t, locale } = useLocale();
  const c = t.carton;
  const { reply, primaryForm, rsvpWindow, openRsvp, wording, allowMaybe, replyLine, otherForms, coupleNames, guestFirstName } = state;
  const pending = reply.status === "pending";
  const live = rsvpWindow === "live";
  const closes = closingDay(primaryForm?.closes_at, locale);
  const opens = shortDate(primaryForm?.opens_at, locale);
  return (
    <section className="sec" id="s-reponse" aria-labelledby="t-rep">
      <h2 className="script big" id="t-rep" data-rv="">
        {pending ? c.replyTitle : c.replyReceived}
      </h2>
      <i className="rule rule--gem" aria-hidden="true" />
      {pending ? (
        <div className="rv-head" data-rv="">
          <p className="rv-big" aria-hidden="true">
            RSVP
          </p>
          <p className="caps">{live ? c.pleaseReply : rsvpWindow === "scheduled" ? c.soonTitle : c.closedTitle}</p>
          {live && closes ? <p className="rv-by">{c.by(closes)}</p> : null}
          {rsvpWindow === "scheduled" && opens ? <p className="rv-by">{c.opensOn(opens)}</p> : null}
        </div>
      ) : null}

      {pending && live ? (
        <div className="rv-card" data-rv="">
          <h3 className="caps">{c.coming}</h3>
          <div className="rv-choice" role="group" aria-label={c.coming}>
            <button type="button" onClick={() => openRsvp("primary", "attending")}>
              <i aria-hidden="true" />
              <span>{wording.labelAttending}</span>
            </button>
            <button type="button" onClick={() => openRsvp("primary", "declined")}>
              <i aria-hidden="true" />
              <span>{wording.labelDeclined}</span>
            </button>
          </div>
          {allowMaybe ? (
            <button type="button" className="rv-maybe" onClick={() => openRsvp("primary", "maybe")}>
              {c.notSure} <u>{wording.labelMaybe}</u>
            </button>
          ) : null}
          <img className="rv-lav" src={CARTON_ART.lavender} alt="" loading="lazy" />
        </div>
      ) : null}
      {pending && rsvpWindow === "closed" ? (
        <div className="rv-card" data-rv="">
          <p>{c.closedHelp(coupleNames)}</p>
        </div>
      ) : null}

      {!pending ? (
        <div className="rv-card" data-rv="">
          <p className="script rv-thanks">{reply.status === "declined" ? c.missYou : c.thanks(guestFirstName)}</p>
          <p>{reply.status === "attending" ? c.thanksYes : reply.status === "maybe" ? c.thanksMaybe : c.thanksNo}</p>
          <p className="rv-line">{replyLine}</p>
          <div className="rv-acts">
            {calendar}
            {live ? (
              <button type="button" className="rv-edit" onClick={() => openRsvp("primary")}>
                {c.editReply}
              </button>
            ) : null}
          </div>
          <img className="rv-lav" src={CARTON_ART.lavender} alt="" loading="lazy" />
        </div>
      ) : null}

      {otherForms.length ? (
        <div className="rv-forms" data-rv="">
          <h3 className="caps">{c.otherForms}</h3>
          {otherForms.map((f) => (
            <button key={f.key} type="button" disabled={!f.onOpen} onClick={f.onOpen}>
              <span>
                <b>{f.title}</b>
                {f.meta ? <small>{f.meta}</small> : null}
              </span>
              <em>{f.state === "done" ? c.formDone : f.state === "soon" ? c.formSoon : f.state === "closed" ? c.formClosed : c.formFill}</em>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** The reply, always one tap away, and the answer once given. Null when the
 *  couple shows no RSVP. */
export function ReplyDock({ state }: { state: State }) {
  const c = useLocale().t.carton;
  const { reply, companions, rsvpWindow, openRsvp } = state;
  if (rsvpWindow === "hidden" || (rsvpWindow === "scheduled" && reply.status === "pending")) return null;
  const live = rsvpWindow === "live";
  if (reply.status === "pending" && live) {
    return (
      <div className="dock off" id="dock">
        <button type="button" className="cta" onClick={() => openRsvp("primary")}>
          {c.dockReply}
        </button>
      </div>
    );
  }
  const toReply = (e: React.MouseEvent) =>
    (e.currentTarget as HTMLElement).closest(".ctn")?.querySelector("#s-reponse")?.scrollIntoView({ block: "start" });
  const people = [reply.status, ...companions.map((p) => reply.companions[p.id]?.rsvp_status)].filter((s) => s === "attending").length;
  const [text, action] =
    reply.status === "pending"
      ? [c.closedTitle, c.contact]
      : reply.status === "attending"
        ? [c.dockYes(people), c.edit]
        : reply.status === "maybe"
          ? [c.dockMaybe, c.confirm]
          : [c.dockNo, c.edit];
  return (
    <div className="dock off" id="dock">
      <div className="status">
        <b>{text}</b>
        {live || reply.status === "pending" ? (
          <button type="button" onClick={live ? () => openRsvp("primary") : toReply}>
            {action}
          </button>
        ) : null}
      </div>
    </div>
  );
}
