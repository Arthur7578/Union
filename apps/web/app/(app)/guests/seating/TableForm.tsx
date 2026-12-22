"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  chairLimit, createTable, resizeTable, seatedAt, type SeatTable, type SeatingPlan, type TableShape,
} from "@union/shared";
import type { SeatingDictionary } from "@/lib/i18n/dictionaries/seating.en";
import { seatingHref, useSeating } from "./context";
import { CheckRow, MiniTable, Options, Sheet, Stepper } from "./ui";

/** The first tree name not in use, then "Table 15". */
export function newTableName(tables: readonly Pick<SeatTable, "name">[], t: SeatingDictionary): string {
  const taken = new Set(tables.map((x) => x.name.toLowerCase()));
  return (
    t.form.newNames.find((n) => !taken.has(n.toLowerCase())) ??
    Array.from({ length: 200 }, (_, i) => t.form.numbered(tables.length + 1 + i)).find((n) => !taken.has(n.toLowerCase()))!
  );
}

/** Adds copies of a table, each with its own name and a free place in the room. */
export function addTables(plan: SeatingPlan, like: Partial<SeatTable> & { capacity: number }, copies: number, t: SeatingDictionary): SeatTable[] {
  let tables = plan.tables;
  for (let i = 0; i < copies; i++) {
    const name = i === 0 && like.name?.trim() ? like.name.trim() : newTableName(tables, t);
    tables = [...tables, createTable({ tables, elements: plan.elements }, { ...like, id: crypto.randomUUID(), name, isHead: !!like.isHead && i === 0 })];
  }
  return tables;
}

/** Adds a table, or edits one. Nothing changes before the button. */
export function TableForm({ table, onClose }: { table?: SeatTable; onClose: () => void }) {
  const { t, plan, people, changePlan } = useSeating();
  const router = useRouter();
  const [draft, setDraft] = useState<SeatTable>(
    () => table ?? createTable({ tables: [], elements: [] }, { id: "draft", name: newTableName(plan.tables, t), capacity: 8, x: 50, y: 50 }),
  );
  const [copies, setCopies] = useState(1);
  const [limit, setLimit] = useState(false);
  const used = table ? seatedAt(table).length : 0;
  const cap = draft.seats.length;
  const max = chairLimit(draft.shape);
  const set = (patch: Partial<SeatTable>) => setDraft({ ...draft, ...patch });
  const reshape = (shape: TableShape) => {
    if (shape === "round" && used > chairLimit("round")) return setLimit(true);
    setLimit(false);
    setDraft({ ...resizeTable(draft, Math.min(cap, chairLimit(shape))), shape });
  };

  const others = (p: SeatingPlan) => (draft.isHead ? p.tables.map((x) => (x.isHead && x.id !== draft.id ? { ...x, isHead: false } : x)) : p.tables);
  const save = () => {
    const name = draft.name.trim() || newTableName(plan.tables, t);
    if (table) changePlan((p) => ({ tables: others(p).map((x) => (x.id === table.id ? { ...draft, name, note: draft.note.trim() } : x)) }), t.form.saved);
    else {
      const { shape, ends, oneSide, isHead, note } = draft;
      changePlan((p) => ({ tables: addTables({ ...p, tables: others(p) }, { shape, ends, oneSide, isHead, note: note.trim(), name, capacity: cap }, copies, t) }), t.form.added(copies));
    }
    onClose();
  };
  const duplicate = () => {
    const { shape, ends, oneSide, rotation } = draft;
    changePlan((p) => ({ tables: addTables(p, { shape, ends, oneSide, rotation, capacity: cap }, 1, t) }), t.form.duplicated);
    onClose();
  };
  const remove = () => {
    if (!table) return;
    const again = seatedAt(table).filter((id) => people.get(id)?.status === "attending").length;
    changePlan((p) => ({ tables: p.tables.filter((x) => x.id !== table.id) }), t.form.removed(table.name, again));
    onClose();
    router.replace(seatingHref.tables);
  };

  return (
    <Sheet
      title={table ? t.form.editTitle : t.form.addTitle}
      onClose={onClose}
      footer={<button type="button" className="ds-btn" onClick={save}>{table ? t.form.save : t.form.submit(copies)}</button>}
    >
      <div style={{ height: 112, display: "grid", placeItems: "center" }}>
        <MiniTable table={{ ...draft, seats: draft.seats.map(() => null) }} box={108} />
      </div>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="seat-name">{t.form.name}</label>
        <input id="seat-name" type="text" maxLength={40} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <Options label={t.form.shape} value={draft.shape} onChange={reshape} options={[{ value: "round", label: t.form.round }, { value: "rect", label: t.form.rect }]} />
      {limit && <p className="ds-error" role="alert" style={{ marginTop: -10, marginBottom: 14 }}>{t.form.roundLimit}</p>}
      {draft.shape === "rect" && (
        <Options label={t.form.sides} value={draft.oneSide ? "one" : "two"} onChange={(v) => set({ oneSide: v === "one" })} options={[{ value: "two", label: t.form.bothSides }, { value: "one", label: t.form.oneSide }]} />
      )}
      <ul role="list" className="ds-group" style={{ marginBottom: 18 }}>
        <li className="ds-row">
          <span style={{ flex: 1 }}>
            <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{t.form.count}</span>
            <span className="ds-row-sub">{used > 1 && cap <= used ? t.form.taken(used) : t.form.max(max, draft.shape === "round")}</span>
          </span>
          <Stepper label={t.form.count} value={cap} min={Math.max(1, used)} max={max} onChange={(n) => setDraft(resizeTable(draft, n))} />
        </li>
        {draft.shape === "rect" && !draft.oneSide && <CheckRow title={t.form.ends} on={draft.ends} onToggle={() => set({ ends: !draft.ends })} />}
        <CheckRow title={t.form.head} sub={t.form.headSub} on={draft.isHead} onToggle={() => set({ isHead: !draft.isHead })} />
      </ul>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="seat-note">{t.form.note}</label>
        <input id="seat-note" type="text" maxLength={200} value={draft.note} placeholder={t.form.notePlaceholder} onChange={(e) => set({ note: e.target.value })} />
      </div>
      {table ? (
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="ds-btn is-ghost" style={{ flex: 1 }} onClick={duplicate}>{t.form.duplicate}</button>
          <button type="button" className="ds-btn is-ghost" style={{ flex: 1, color: "var(--ds-danger)" }} onClick={remove}>{t.form.remove}</button>
        </div>
      ) : (
        <ul role="list" className="ds-group">
          <li className="ds-row">
            <span className="ds-row-title" style={{ flex: 1, whiteSpace: "normal" }}>{t.form.copies}</span>
            <Stepper label={t.form.copies} value={copies} min={1} max={20} onChange={setCopies} />
          </li>
        </ul>
      )}
    </Sheet>
  );
}

