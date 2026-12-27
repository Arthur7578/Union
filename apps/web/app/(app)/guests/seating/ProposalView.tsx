"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { applyLots, createTable, isCouple, seatedAt, tableIssues, toSeat, type SeatLot, type SeatingPlan, type People } from "@union/shared";
import { seatingHref, useSeating } from "./context";
import { ungrouped } from "./GuideGroups";
import { useLots } from "./GuideLots";
import { newTableName } from "./TableForm";
import { Head, MiniTable, Note } from "./ui";

/** The plan with these parties at their tables, everyone on a chair. */
export const planWith = (lots: readonly SeatLot[], plan: SeatingPlan, people: People, released: readonly string[], t: Parameters<typeof newTableName>[1]) =>
  applyLots(lots, plan, people, released, (tables, shape, capacity) =>
    createTable({ tables: [...tables], elements: plan.elements }, { id: crypto.randomUUID(), name: newTableName(tables, t), shape, capacity }));

const none: string[] = [];

/**
 * "Suggest a plan": where Union would seat everyone still waiting, to accept
 * as it is or to adjust in the guide. Nobody already seated moves, and nothing
 * changes before the last button.
 */
export function ProposalView() {
  const { t, s, plan, people, name, change } = useSeating();
  const router = useRouter();
  // Tables released in the guide are its own business: here nobody moves.
  const { lots } = useLots(none);
  const p = t.proposal;
  const waiting = toSeat(plan, people);
  const proposed = useMemo(() => planWith(lots, plan, people, none, t), [lots, plan, people, t]);
  const before = new Map(plan.tables.map((x) => [x.id, seatedAt(x)]));
  const changed = proposed.tables.filter((x) => seatedAt(x).length > (before.get(x.id)?.length ?? 0));
  const lost = ungrouped(people).filter((x) => waiting.includes(x.id)).length;

  if (!waiting.length)
    return (
      <div className="ds-narrow">
        <Head title={p.title} back={seatingHref.tables} />
        <p className="ds-lead">{t.home.allSeated}</p>
        <div className="ds-dock"><Link href={seatingHref.tables} className="ds-btn">{t.guide.seePlan}</Link></div>
      </div>
    );
  return (
    <div className="ds-narrow">
      <Head title={p.title} sub={p.sub} back={seatingHref.tables} />
      <p className="ds-lead">{p.lead(waiting.length, changed.length)}</p>
      {waiting.some(isCouple) && (
        <Note action={<Link href={seatingHref.guide(1)} className="ds-link">{p.coupleAction}</Link>}>{p.couple}</Note>
      )}
      {lost > 0 && (
        <Note action={<Link href={seatingHref.guide(0)} className="ds-link">{t.guide.sort}</Link>}>{t.guide.lotsUngrouped(lost)}</Note>
      )}
      <ul role="list" className="ds-group">
        {changed.map((table) => {
          const already = before.get(table.id);
          const added = seatedAt(table).filter((id) => !already?.includes(id));
          const stay = (already ?? []).filter((id) => people.get(id)?.status !== "declined");
          const issue = tableIssues(table, proposed, people)[0];
          return (
            <li key={table.id} className="ds-row" style={{ gap: 14 }}>
              <span style={{ width: 58, flexShrink: 0 }}><MiniTable table={table} box={56} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{table.name}</span>
                {!already && <span className="ds-badge">{t.guide.newTable}</span>}
                <span style={{ display: "block", marginTop: 3, fontSize: 14.5, lineHeight: 1.4 }}>{added.map(name).join(", ")}</span>
                {stay.length > 0 && <span className="ds-row-sub">{p.stay(stay.map(name).join(", "))}</span>}
                {issue && <span className="ds-row-sub ds-why is-warn">{t.issue(issue, name)}</span>}
              </span>
              <span className="ds-row-sub ds-num">{seatedAt(table).length}/{table.seats.length}</span>
            </li>
          );
        })}
      </ul>
      <div className="ds-dock">
        <button type="button" className="ds-btn is-ghost" onClick={() => {
          if (s.released.length) change(() => ({ released: [] }));
          router.push(seatingHref.guide(3));
        }}>{p.adjust}</button>
        <button type="button" className="ds-btn" onClick={() => {
          change(() => ({ plan: proposed, lots: null, lotsKey: "", released: [] }), t.guide.created(waiting.length));
          router.replace(seatingHref.tables);
        }}>{p.accept}</button>
      </div>
    </div>
  );
}
