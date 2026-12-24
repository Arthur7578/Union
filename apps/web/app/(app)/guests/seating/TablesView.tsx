"use client";

import React, { useState } from "react";
import Link from "next/link";
import { findSeat, freeChairs, seatedAt, tableIssues, toSeat } from "@union/shared";
import { TopBar } from "./TopBar";
import { seatingHref, useSeating } from "./context";
import { MoveSheet, PickSheet } from "./peopleSheets";
import { TableForm } from "./TableForm";
import { UnconfirmedSeats, WhoCountsRow } from "./WhoCounts";
import { Icon, MiniTable, Note, OpenRow, Sheet } from "./ui";

/** Where the plan stands, what needs attention, and every table. */
export function TablesView() {
  const { t, plan, people, name } = useSeating();
  const [sheet, setSheet] = useState<null | "pick" | "add" | "unsure" | { move: string[] }>(null);
  const close = () => setSheet(null);

  const everyone = [...people.values()];
  // Everyone who may come, whatever counts today: ticking a reply must move
  // people from one part of the bar to another, never change the total.
  const invited = everyone.filter((p) => p.status !== "declined");
  const placed = invited.filter((p) => findSeat(plan.tables, p.id)).length;
  const waiting = toSeat(plan, people).length;
  const free = plan.tables.reduce((n, x) => n + freeChairs(x), 0);
  const unsure = invited.filter((p) => !p.counted && !findSeat(plan.tables, p.id));
  const later = (["maybe", "pending"] as const).flatMap((s) => {
    const n = unsure.filter((p) => p.status === s).length;
    return n ? [t.counts.by[s](n)] : [];
  });
  const wishes = (kind: string) => plan.wishes.filter((w) => w.kind === kind).length;
  const some = plan.tables.length > 0;

  return (
    <>
      <TopBar current="tables" />
      <section style={{ margin: "0 2px 18px" }}>
        <strong className="ds-num" style={{ fontSize: 19 }}>{t.home.placed(placed, invited.length)}</strong>
        <div className="ds-meter" style={{ marginTop: 10 }} aria-hidden>
          {placed > 0 && <span style={{ flexGrow: placed, background: "var(--ds-coming)" }} />}
          {waiting > 0 && <span style={{ flexGrow: waiting, background: "var(--ds-accent)" }} />}
          {unsure.length > 0 && <span style={{ flexGrow: unsure.length, background: "var(--ds-line-strong)" }} />}
        </div>
        {(waiting > 0 || later.length > 0) && (
          <ul role="list" className="ds-legend ds-num" style={{ marginTop: 6, padding: 0 }}>
            {waiting > 0 && <li><span className="ds-dot" style={{ background: "var(--ds-accent)" }} />{t.home.toSeat(waiting)}</li>}
            {later.length > 0 && <li><span className="ds-dot" style={{ background: "var(--ds-line-strong)" }} />{t.home.later(later)}</li>}
          </ul>
        )}
        {/* Free chairs are only worth a word when they run short, or when nobody is left to sit on them. */}
        {waiting > 0 && free < waiting && (
          <p className="ds-quiet ds-num" style={{ marginTop: 4 }}>
            {some ? t.home.short(waiting, free) : t.home.noTables}
          </p>
        )}
      </section>
      <ul role="list" className="ds-group" style={{ marginBottom: 14 }}>
        <WhoCountsRow />
      </ul>

      {waiting > 0 ? (
        <section className="ds-card" style={{ padding: 16, marginBottom: 14 }}>
          <strong style={{ fontSize: 17 }}>{some ? t.home.guideMore : t.home.guideNew}</strong>
          <p className="ds-quiet" style={{ margin: "4px 0 12px" }}>{some ? t.home.guideMoreBody : t.home.guideNewBody}</p>
          <Link href={seatingHref.guide(0)} className={`ds-btn${some ? " is-ghost" : ""}`} style={{ width: "100%" }}>
            {some ? t.home.resume : t.home.start}
          </Link>
        </section>
      ) : (
        placed > 0 && (
          <Note tone="good" action={<Link href={seatingHref.share} className="ds-link">{t.home.share}</Link>}>
            <b>{unsure.length ? t.home.countedSeated : t.home.allSeated}</b>{" "}
            {!unsure.length && free > 0 ? t.home.spare(free) : t.home.allSeatedBody}
          </Note>
        )
      )}

      <UnconfirmedSeats />

      <ul role="list" className="ds-group">
        <OpenRow title={t.home.wishes} sub={t.home.wishesSub(wishes("near"), wishes("apart"))} href={seatingHref.wishes} />
        {unsure.length > 0 && <OpenRow title={t.home.unsure} sub={t.home.unsureSub(unsure.length)} onClick={() => setSheet("unsure")} />}
      </ul>

      <div className="ds-heading-row">
        <h2 className="ds-h2">{some ? t.tables(plan.tables.length) : t.home.noTable}</h2>
        <button type="button" className="ds-btn is-ghost" onClick={() => setSheet("add")}>
          <Icon name="plus" size={16} />
          {t.home.add}
        </button>
      </div>
      <div className="ds-seat-cards">
        {plan.tables.map((table) => {
          const seated = seatedAt(table);
          const names = seated.filter((id) => people.get(id)?.status !== "declined").map(name);
          const issues = tableIssues(table, plan, people);
          const cap = table.seats.length;
          return (
            <Link key={table.id} href={seatingHref.table(table.id)} className="ds-seat-card">
              <MiniTable table={table} box={76} />
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 8, fontWeight: 600, fontSize: 16 }}>
                  <span style={{ overflowWrap: "anywhere" }}>{table.name}</span>
                  <span className="ds-num" style={{ color: seated.length === cap ? "var(--ds-coming-strong)" : "var(--ds-muted)" }}>
                    {seated.length}/{cap}
                  </span>
                </span>
                <span style={{ display: "block", marginTop: 3, fontSize: 14, lineHeight: 1.4, color: "var(--ds-ink-2)" }}>
                  {names.join(", ") || t.home.nobody}
                </span>
                {issues[0] && <span className="ds-row-sub ds-why is-warn">{t.issue(issues[0], name)}</span>}
              </span>
            </Link>
          );
        })}
      </div>

      {waiting > 0 && some && (
        <div className="ds-dock">
          <button type="button" className="ds-btn is-ghost" onClick={() => setSheet("pick")}>{t.home.toSeat(waiting)}</button>
          <Link href={seatingHref.proposal} className="ds-btn">{t.home.propose}</Link>
        </div>
      )}

      {sheet === "add" && <TableForm onClose={close} />}
      {sheet === "pick" && <PickSheet table={null} onClose={close} onChoose={(ids) => setSheet({ move: ids })} />}
      {sheet && typeof sheet === "object" && <MoveSheet ids={sheet.move} onClose={close} />}
      {sheet === "unsure" && (
        <Sheet title={t.unsure.title} onClose={close}>
          <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>{t.unsure.lead}</p>
          <ul role="list" className="ds-group">
            {unsure.map((p) => (
              <li key={p.id} className="ds-row">
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="ds-row-title">{p.fullName}</span>
                  <span className="ds-badge is-unsure">{t.status[p.status as "maybe" | "pending"]}</span>
                </span>
                {some && (
                  <button type="button" className="ds-link" style={{ minHeight: 44 }} onClick={() => setSheet({ move: [p.id] })}>
                    {t.unsure.keep}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
