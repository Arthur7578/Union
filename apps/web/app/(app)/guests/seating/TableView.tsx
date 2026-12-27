"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  freeChairs, hasWish, isCouple, nextChair, seatedAt, tableIssues, tableScore, tidyTable, toSeat, vacate, type SeatTable,
} from "@union/shared";
import { seatingHref, useSeating } from "./context";
import { GuestSheet, MoveSheet, PickSheet, SeatSheet, WishSheet, swapChairs } from "./peopleSheets";
import { Stage, linksOf, type LinkKind } from "./Stage";
import { TableForm } from "./TableForm";
import { Head, Icon, Note, Sheet } from "./ui";
import { ChevronRight } from "@/components/icons";

type Open =
  | null | { kind: "seat" | "guest"; i: number } | { kind: "pick" | "edit" } | { kind: "move"; id: string }
  | { kind: "wish"; wish: "near" | "apart"; id: string } | { kind: "locked"; after: SeatTable };

/** One table, chair by chair. */
export function TableView({ id }: { id: string }) {
  const { t, plan, people, name, status, say, changePlan } = useSeating();
  const [open, setOpen] = useState<Open>(null);
  const [compare, setCompare] = useState<{ after: SeatTable; unlocks: boolean } | null>(null);
  const table = plan.tables.find((x) => x.id === id);
  const close = () => setOpen(null);
  if (!table)
    return (
      <>
        <Head title={t.title} back={seatingHref.tables} />
        <p className="ds-quiet">{t.table.missing}</p>
      </>
    );
  if (compare) return <Compare before={table} {...compare} onClose={() => setCompare(null)} />;

  const issues = tableIssues(table, plan, people);
  const seated = seatedAt(table);
  const links = new Set(linksOf(table, people, plan.wishes).map((l) => l.kind));
  const gone = seated.filter((x) => status(x) === "declined");
  const unsure = seated.some((x) => status(x) === "maybe" || status(x) === "pending");
  const locked = table.locked.some((l, i) => l && table.seats[i]);
  const next = plan.tables[(plan.tables.indexOf(table) + 1) % plan.tables.length];
  const replace = (after: SeatTable, message: string) => changePlan((p) => ({ tables: p.tables.map((x) => (x.id === table.id ? after : x)) }), message);

  // Union never rearranges a table without showing it first.
  const improve = () => {
    const score = tableScore(table, people, plan.wishes);
    const better = tidyTable(table, people, plan.wishes);
    if (tableScore(better, people, plan.wishes) > score + 0.01) return setCompare({ after: better, unlocks: false });
    const loose = { ...table, locked: table.locked.map((l, i) => l && table.isHead && isCouple(table.seats[i] ?? "")) };
    const best = tidyTable(loose, people, plan.wishes);
    if (tableScore(best, people, plan.wishes) > score + 0.01) return setOpen({ kind: "locked", after: best });
    say(t.table.noBetter);
  };

  return (
    <>
      <Head
        title={table.name}
        sub={t.table.used(seated.length, table.seats.length)}
        back={seatingHref.tables}
        right={
          <>
            <button type="button" className="ds-back" onClick={() => setOpen({ kind: "edit" })} aria-label={t.table.edit}>
              <Icon name="edit" />
            </button>
            {next !== table && (
              <Link href={seatingHref.table(next.id)} replace className="ds-back" aria-label={t.table.next}>
                <ChevronRight stroke="currentColor" size={16} />
              </Link>
            )}
          </>
        }
      />
      <div className="ds-split">
        <div>
          {gone.map((x) => (
            <Note key={x} action={
              <button type="button" className="ds-link" onClick={() => changePlan((p) => ({ tables: vacate(p.tables, [x]) }), t.guest.freed(name(x)))}>{t.table.free}</button>
            }>
              <b>{t.table.goneTitle(name(x))}</b> {t.table.goneBody}
            </Note>
          ))}
          <Stage
            table={table}
            onTap={(i) => setOpen({ kind: table.seats[i] ? "guest" : "seat", i })}
            onSwap={(i, j) => {
              const [a, b] = [name(table.seats[i]!), table.seats[j] ? name(table.seats[j]!) : null];
              replace(swapChairs(table, i, j), b ? t.table.swapped(a, b) : t.table.onChair(a, j + 1));
            }}
          />
          <p className="ds-quiet" style={{ textAlign: "center", margin: "14px 0" }}>{t.table.hint}</p>
        </div>
        <div>
          {table.note && <Note tone="good">{table.note}</Note>}
          {issues.map((issue) => (
            <Note key={issue.kind + issue.a} action={issue.kind === "coupleNotSideBySide" && (
              <button type="button" className="ds-link" onClick={improve}>{t.table.better}</button>
            )}>
              {t.issue(issue, name)}
            </Note>
          ))}
          {(links.size > 0 || locked || unsure || gone.length > 0) && (
            <>
              <h2 className="ds-h2">{t.table.legend}</h2>
              <ul role="list" className="ds-legend">
                {LEGEND.filter((k) => links.has(k)).map((k) => (
                  <li key={k}>
                    <svg width="26" height="16" aria-hidden className={linkClass(k)}>
                      <path d="M3 8H23" strokeWidth="5" strokeDasharray={k === "apart" ? "1 9" : k.endsWith("Far") ? "7 8" : undefined} />
                    </svg>
                    {t.table.legendItems[k]}
                  </li>
                ))}
                {locked && <li><span style={{ width: 26, display: "grid", placeItems: "center" }}><Icon name="lock" size={17} /></span>{t.table.legendItems.locked}</li>}
                {unsure && <li><span className="ds-legend-box" />{t.table.legendItems.unsure}</li>}
                {gone.length > 0 && <li><span className="ds-legend-box is-gone" />{t.table.legendItems.gone}</li>}
              </ul>
            </>
          )}
          <div className="ds-dock">
            <button type="button" className="ds-btn is-ghost" disabled={seated.length < 2} onClick={improve}>{t.table.tidy}</button>
            <button type="button" className="ds-btn" disabled={!freeChairs(table) || !toSeat(plan, people).length} onClick={() => setOpen({ kind: "pick" })}>
              {t.table.addGuests}
            </button>
          </div>
        </div>
      </div>

      {open?.kind === "seat" && <SeatSheet table={table} seat={open.i} onClose={close} />}
      {open?.kind === "guest" && (
        <GuestSheet table={table} seat={open.i} onClose={close} onMove={(x) => setOpen({ kind: "move", id: x })} onWish={(wish, x) => setOpen({ kind: "wish", wish, id: x })} />
      )}
      {open?.kind === "pick" && <PickSheet table={table} onClose={close} />}
      {open?.kind === "edit" && <TableForm table={table} onClose={close} />}
      {open?.kind === "move" && <MoveSheet ids={[open.id]} onClose={close} />}
      {open?.kind === "wish" && <WishSheet kind={open.wish} from={open.id} onClose={close} />}
      {open?.kind === "locked" && (
        <Sheet title={t.table.lockedTitle} onClose={close}>
          <p style={{ margin: "0 2px 14px" }}>{t.table.lockedBody(t.names(table.seats.filter((x, i) => x && table.locked[i] && !open.after.locked[i]).map((x) => name(x!))))}</p>
          <button type="button" className="ds-btn" style={{ width: "100%" }} onClick={() => {
            setCompare({ after: open.after, unlocks: true });
            close();
          }}>
            {t.table.lockedSee}
          </button>
        </Sheet>
      )}
    </>
  );
}

const LEGEND: LinkKind[] = ["partnerNear", "partnerFar", "nearNear", "nearFar", "apart"];
const linkClass = (k: LinkKind) => (k === "apart" ? "ds-link-apart" : k.startsWith("partner") ? "ds-link-partner" : "ds-link-near");

/** Before and after, nothing applied until the couple says so. */
function Compare({ before, after, unlocks, onClose }: { before: SeatTable; after: SeatTable; unlocks: boolean; onClose: () => void }) {
  const { t, plan, people, name, changePlan } = useSeating();
  const [showAfter, setShowAfter] = useState(true);
  const moved = new Set(after.seats.filter((x, i): x is string => x != null && before.seats[i] !== x));
  const then = tableIssues(after, plan, people);
  const fixed = tableIssues(before, plan, people).filter((i) => !then.some((j) => j.kind === i.kind && j.a === i.a));
  const met = !fixed.length && after.seats.some((x, i) => {
    const j = nextChair(after, i);
    return x && j != null && after.seats[j] && hasWish(plan.wishes, "near", x, after.seats[j]!);
  });
  return (
    <>
      <Head title={t.table.compare} sub={t.table.compareSub(before.name)} back={seatingHref.tables} />
      <div className="ds-split">
        <div>
          <div className="ds-segments" role="group" aria-label={t.table.compare}>
            <button type="button" aria-pressed={!showAfter} onClick={() => setShowAfter(false)}>{t.table.before}</button>
            <button type="button" aria-pressed={showAfter} onClick={() => setShowAfter(true)}>{t.table.after}</button>
          </div>
          <Stage table={showAfter ? after : before} moved={moved} />
        </div>
        <div>
          <h2 className="ds-h2">{t.table.changes}</h2>
          <ul role="list" className="ds-group">
            {fixed.map((i) => (
              <li key={i.a} className="ds-row"><span className="ds-why">{"b" in i ? t.fixed(name(i.a), name(i.b)) : name(i.a)}</span></li>
            ))}
            {met && <li className="ds-row"><span className="ds-why">{t.table.wishMet}</span></li>}
            <li className="ds-row">
              <span>
                <span className="ds-row-title">{t.table.moves(moved.size)}</span>
                <span className="ds-row-sub">{[...moved].map(name).join(", ")}</span>
              </span>
            </li>
            {unlocks && <li className="ds-row"><span className="ds-row-sub">{t.table.unlocks}</span></li>}
          </ul>
          <div className="ds-dock">
            <button type="button" className="ds-btn is-ghost" onClick={onClose}>{t.table.keep}</button>
            <button type="button" className="ds-btn" onClick={() => {
              changePlan((p) => ({ tables: p.tables.map((x) => (x.id === before.id ? after : x)) }), t.table.applied);
              onClose();
            }}>
              {t.table.apply}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
