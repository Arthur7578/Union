"use client";

import React, { useState } from "react";
import Link from "next/link";
import { roomPlan, stayRoom, stayStatus, type RoomBlock } from "@union/shared";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { Icon, OpenRow } from "../seating/ui";
import { HouseholdPicker, LodgeSheet, fullNames, householdNote, occupancyText, peopleAt } from "./household";
import type { Stays, Where } from "./useStays";

export const stayHref = (id: string) => `/guests/stays?stay=${encodeURIComponent(id)}`;

/** The booking status, or what the couple once typed; "Full" says it all. */
export function StayBadge({ s, stay }: { s: Stays; stay: RoomBlock }) {
  const { t } = s;
  const capacity = s.capacityOf(stay);
  const { full, over } = stayRoom(capacity.people, peopleAt(s, stay.id), capacity.partial);
  if (over > 0) return <span className="ds-badge is-warn">{capacity.partial ? t.rooms.missing(over) : t.over(over)}</span>;
  if (full && capacity.people) return <span className="ds-badge">{t.full}</span>;
  const status = stayStatus(stay.status);
  const text = status ? t.status[status] : stay.status?.trim();
  if (!text) return null;
  return <span className={`ds-badge${status === "confirmed" ? "" : status === "to_contact" ? " is-warn" : " is-unsure"}`}>{text}</span>;
}

function StayCard({ s, stay }: { s: Stays; stay: RoomBlock }) {
  const { plan, t } = s;
  const homes = plan.byStay.get(stay.id) ?? [];
  const n = homes.flat().length;
  const { people: capacity, partial, from, beds, extra } = s.capacityOf(stay);
  const rooms = s.roomsOf(stay.id);
  const { noRoom } = roomPlan(s.people, homes.flat(), s.spots, rooms);
  return (
    <article className="ds-card" aria-label={stay.name}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <h3 className="ds-task-title" style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>{stay.name}</h3>
        <StayBadge s={s} stay={stay} />
      </div>
      {stay.price_note && <p className="ds-row-sub" style={{ margin: "2px 0 0", whiteSpace: "normal" }}>{stay.price_note}</p>}
      {!!capacity && !partial && (
        <div className="ds-meter" aria-hidden style={{ marginTop: 14 }}>
          {n > 0 && <span style={{ flexGrow: Math.min(n, capacity), background: n > capacity ? "var(--ds-waiting)" : "var(--ds-coming)" }} />}
          {n < capacity && <span style={{ flexGrow: capacity - n, background: "var(--ds-track)" }} />}
        </div>
      )}
      <p className="ds-num" style={{ margin: "10px 0 0", fontWeight: 600 }}>{occupancyText(s, stay)}</p>
      {rooms.length > 0 && <p className="ds-row-sub" style={{ margin: 0, whiteSpace: "normal" }}>{t.rooms.cardLine(rooms.length, noRoom.flat().length)}</p>}
      {from === "typed" && beds != null && (
        <p className={`ds-row-sub ds-num${extra ? " ds-why is-warn" : ""}`} style={{ margin: 0, whiteSpace: "normal" }}>{t.rooms.bedsFor(beds, capacity)}</p>
      )}
      {homes.length ? (
        <ul role="list" style={{ listStyle: "none", margin: "4px 0 0", padding: 0, color: "var(--ds-ink-2)" }}>
          {homes.map((ids) => <li key={ids[0]} style={{ padding: "2px 0", overflowWrap: "anywhere" }}>{fullNames(s, ids)}</li>)}
        </ul>
      ) : (
        <p className="ds-quiet" style={{ margin: "4px 0 0" }}>{t.nobody}</p>
      )}
      <Link href={stayHref(stay.id)} className="ds-btn is-ghost is-small" aria-label={t.manageNamed(stay.name)} style={{ marginTop: 14 }}>
        {t.manage}
        <ChevronRight stroke="currentColor" />
      </Link>
    </article>
  );
}

/** Places with who sleeps there, then everyone still to house. */
export function StaysList({ s }: { s: Stays }) {
  const { stays, plan, t } = s;
  const [chosen, setPicked] = useState<string[]>([]);
  const [sheet, setSheet] = useState<{ ids: string[]; now: Where } | null>(null);
  const waiting = plan.waiting.flat();
  // Someone housed since then is no longer picked.
  const picked = chosen.filter((id) => waiting.includes(id));
  const housed = [...plan.byStay.values()].flat(2).length;

  const add = (
    <Link href={stayHref("new")} className={`ds-btn is-small${stays.length ? " is-ghost" : ""}`}>
      <Icon name="plus" size={16} />
      {t.add}
    </Link>
  );
  return (
    <>
      <header className="ds-header" style={{ alignItems: "center" }}>
        <Link href="/guests/hosting" className="ds-back" aria-label={t.back}>
          <ChevronLeft stroke="currentColor" />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="ds-h1" style={{ fontSize: 27 }}>{t.title}</h1>
          <div className="ds-row-sub ds-num">{t.summary(housed, waiting.length)}</div>
        </div>
      </header>
      <div className="ds-split">
        <section>
          {stays.length > 0 ? (
            <>
              <div className="ds-heading-row" style={{ marginTop: 0 }}>
                <h2 className="ds-h2">{t.places}</h2>
                {add}
              </div>
              <div style={{ display: "grid", gap: 12 }}>
                {stays.map((stay) => <StayCard key={stay.id} s={s} stay={stay} />)}
              </div>
            </>
          ) : (
            <div className="ds-card">
              <h2 className="ds-task-title" style={{ margin: 0 }}>{t.emptyTitle}</h2>
              <p className="ds-quiet" style={{ margin: "4px 0 14px" }}>{t.emptyBody}</p>
              {add}
            </div>
          )}
        </section>
        <section>
          <h2 className="ds-h2">{t.waiting(waiting.length)}</h2>
          {waiting.length > 0 ? (
            <>
              <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>{t.waitingLead}</p>
              <HouseholdPicker s={s} picked={picked} onPick={setPicked} />
            </>
          ) : (
            <p className="ds-quiet">{t.allHoused}</p>
          )}
          {plan.own.length > 0 && (
            <>
              <h2 className="ds-h2">{t.own(plan.own.flat().length)}</h2>
              <ul role="list" className="ds-group">
                {plan.own.map((ids) => (
                  <OpenRow key={ids[0]} title={fullNames(s, ids)} sub={householdNote(s, ids)} onClick={() => setSheet({ ids, now: "own" })} />
                ))}
              </ul>
            </>
          )}
          {picked.length > 0 && (
            <div className="ds-dock">
              <button type="button" className="ds-btn" disabled={s.busy} onClick={() => setSheet({ ids: picked, now: "waiting" })}>
                {t.choose(picked.length)}
              </button>
            </div>
          )}
        </section>
      </div>
      {sheet && (
        <LodgeSheet s={s} {...sheet} onClose={() => setSheet(null)} onDone={(ids) => setPicked((p) => p.filter((id) => !ids.includes(id)))} />
      )}
    </>
  );
}
