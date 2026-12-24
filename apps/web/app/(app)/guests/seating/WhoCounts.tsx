"use client";

import React, { useState } from "react";
import Link from "next/link";
import { findSeat, isCouple, vacate, type SeatStatus } from "@union/shared";
import { seatingHref, useSeating } from "./context";
import { CheckRow, Note, OpenRow, Sheet } from "./ui";

const OPTIONAL = ["maybe", "pending"] as const;

/** Whose reply counts as "to seat": one choice for everyone, in a row that
 *  says how many people that makes, and who is left out. */
export function WhoCountsRow() {
  const { t, people, counts, setCounts } = useSeating();
  const [open, setOpen] = useState(false);
  const w = t.counts;
  const guests = [...people.values()].filter((p) => !isCouple(p.id));
  const n = (status: SeatStatus) => guests.filter((p) => p.status === status).length;
  const invited = [...people.values()].filter((p) => p.status !== "declined");
  const total = invited.filter((p) => p.counted).length;
  const some = (which: readonly SeatStatus[]) => which.filter((s) => n(s) > 0).map((s) => w.by[s](n(s)));
  const summary = w.now(
    [...some(["attending", ...OPTIONAL.filter((s) => counts[s])]), ...(people.size > guests.length ? [w.couple] : [])],
    some(OPTIONAL.filter((s) => !counts[s])),
  );
  return (
    <>
      <OpenRow title={w.title} sub={summary} onClick={() => setOpen(true)} />
      {open && (
        <Sheet title={w.title} onClose={() => setOpen(false)}>
          <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>{w.lead}</p>
          <ul role="list" className="ds-group">
            <CheckRow title={w.attending} sub={w.always(n("attending"))} on locked />
            {OPTIONAL.map((s) => (
              <CheckRow key={s} title={w[s]} sub={t.people(n(s))} on={counts[s]} onToggle={() => void setCounts({ ...counts, [s]: !counts[s] })} />
            ))}
          </ul>
          <p className="ds-num" style={{ margin: "14px 2px 6px", fontWeight: 600 }} aria-live="polite">{w.total(total, invited.length, people.size > guests.length)}</p>
          <p className="ds-hint">{w.hint}</p>
        </Sheet>
      )}
    </>
  );
}

/** Chairs held by someone the rule does not count: declined, or not confirmed
 *  while only those coming count. Freed all at once, by reply, or one by one. */
export function UnconfirmedSeats() {
  const { t, plan, people, name, changePlan } = useSeating();
  const [open, setOpen] = useState(false);
  const w = t.unconfirmed;
  const seats = [...people.values()].flatMap((p) => {
    const at = p.counted ? null : findSeat(plan.tables, p.id);
    return at ? [{ id: p.id, person: p, table: at.table }] : [];
  });
  if (!seats.length) return null;
  const free = (ids: string[]) => changePlan((x) => ({ tables: vacate(x.tables, ids) }), w.freed(ids.length));
  const groups = (["declined", "maybe", "pending"] as const).flatMap((status) => {
    const rows = seats.filter((x) => x.person.status === status);
    return rows.length ? [{ status, rows }] : [];
  });
  return (
    <>
      <Note action={<button type="button" className="ds-link" style={{ minHeight: 44 }} onClick={() => setOpen(true)}>{w.see}</button>}>
        {seats.length === 1 && seats[0].person.status === "declined"
          ? t.home.gone(name(seats[0].id), seats[0].table.name)
          : <><b>{w.title(seats.length)}</b> {w.detail(groups.map((g) => w.by[g.status](g.rows.length)))}</>}
      </Note>
      {open && (
        <Sheet title={w.sheet} onClose={() => setOpen(false)}>
          <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>{w.lead}</p>
          {groups.map(({ status, rows }) => (
            <section key={status}>
              <div className="ds-heading-row">
                <h3 className="ds-h2">{w.by[status](rows.length)}</h3>
                {rows.length > 1 && (
                  <button type="button" className="ds-link" style={{ minHeight: 44 }} aria-label={w.freeAllOf(w.by[status](rows.length))} onClick={() => free(rows.map((x) => x.id))}>{w.freeAll}</button>
                )}
              </div>
              <ul role="list" className="ds-group">
                {rows.map((x) => (
                  <li key={x.id} className="ds-row">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{x.person.fullName}</span>
                      <Link className="ds-row-sub" href={seatingHref.table(x.table.id)}>{x.table.name}</Link>
                    </span>
                    <button type="button" className="ds-link" style={{ minHeight: 44 }} aria-label={w.freeOne(name(x.id))} onClick={() => free([x.id])}>{w.free}</button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Sheet>
      )}
    </>
  );
}
