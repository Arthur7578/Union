"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  RECT_MAX, ROUND_MAX, buildLots, createTable, fitLots, households, isCouple, keptAt, lotClash, lotPool, lotWishes, moveInLots, reshapeLot, seatedAt,
  startedTables, type SeatLot,
} from "@union/shared";
import { seatingHref, useSeating } from "./context";
import { who } from "./peopleSheets";
import { Icon, MiniTable, Note, OpenRow, Options, Sheet, Stepper } from "./ui";
import { ungrouped } from "./GuideGroups";

/**
 * The guide's groups of people. Rebuilt when what they come from changes
 * (replies, groups, wishes, tables, settings), kept as the couple edited them
 * otherwise. `only`: the released tables to go by instead of the guide's.
 */
export function useLots(only?: readonly string[]) {
  const { s, plan, people } = useSeating();
  const released = only ?? s.released;
  const key = useMemo(
    () =>
      JSON.stringify([
        s.mix, released, plan.maxPerTable,
        lotPool(plan, people, released).map((id) => [id, people.get(id)?.groups]),
        plan.tables.map((x) => [x.id, x.seats.length, seatedAt(x).length]),
        plan.wishes.filter((w) => w.kind !== "split"),
      ]),
    [s.mix, released, plan, people],
  );
  const lots = useMemo(
    () => (s.lots && s.lotsKey === key ? s.lots : buildLots(plan, people, { mix: s.mix, released })),
    [s.lots, s.lotsKey, key, plan, people, s.mix, released],
  );
  return { lots, key };
}

function useLotText() {
  const { t, people } = useSeating();
  const count = (ids: readonly string[]) => {
    const m = new Map<string, number>();
    const here = ids.flatMap((id) => people.get(id) ?? []).filter((p) => p.status !== "declined");
    // Someone in several groups counts in the one most people here share.
    const sharing = (g: string) => here.filter((p) => p.groups.includes(g)).length;
    for (const p of here) {
      const g = isCouple(p.id) ? t.couple : p.groups.length ? p.groups.reduce((a, b) => (sharing(b) > sharing(a) ? b : a)) : t.noGroup;
      m.set(g, (m.get(g) ?? 0) + 1);
    }
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  return {
    title: (l: SeatLot, i: number) => count(l.ids).map(([g]) => g).filter((g) => g !== t.noGroup).join(" + ") || t.guide.lotNumber(i + 1),
    summary: (l: SeatLot) => count(l.ids).map(([g, n]) => `${n} ${g}`).join(", "),
  };
}

type Moving = { from: number; ids: string[]; all: string[]; whole: boolean };

/** Step 4: who with whom, before any table. */
export function LotsStep() {
  const { t, s, plan, people, name, change, changePlan } = useSeating();
  const g = t.guide;
  const { lots, key } = useLots();
  const { title } = useLotText();
  const [opened, setOpened] = useState<number | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);
  const close = () => {
    setOpened(null);
    setMoving(null);
  };

  const started = startedTables(plan);
  const isFree = (id: string) => s.released.includes(id);
  const free = started.filter((x) => isFree(x.id));
  const names = (ids: string[]) => t.names(started.filter((x) => ids.includes(x.id)).map((x) => x.name));
  const lost = ungrouped(people).filter((p) => lots.some((l) => l.ids.includes(p.id)));
  const anyGroup = [...people.values()].some((p) => p.group);
  const tableOf = (l: SeatLot) => plan.tables.find((x) => x.id === l.tableId);
  const keptIn = (l: SeatLot) => {
    const x = tableOf(l);
    return x ? keptAt(x, s.released) : [];
  };
  const here = (ids: string[]) => ids.filter((id) => people.get(id)?.status !== "declined");
  const list = (ids: string[]) =>
    ids.map((id, i) => (
      <React.Fragment key={id}>
        {i > 0 && ", "}
        {people.get(id)?.group || isCouple(id) ? name(id) : <b className="ds-why is-warn">{name(id)}</b>}
      </React.Fragment>
    ));

  const put = (m: Moving, to: number | null) => {
    // Moving one of a couple is a choice: stop warning about it.
    const split = m.ids.flatMap((id) => {
      const partner = people.get(id)?.partnerId;
      return partner && !isCouple(id) && !m.ids.includes(partner) && lots[m.from].ids.includes(partner) ? [{ a: id, b: partner, kind: "split" as const }] : [];
    });
    change((x) => ({ lots: moveInLots(lots, m.ids, m.from, to), lotsKey: key, plan: split.length ? { ...x.plan, wishes: [...x.plan.wishes, ...split] } : x.plan }), g.lotsChanged);
    close();
  };

  const lot = opened == null ? null : lots[opened];
  const kept = lot ? keptIn(lot) : [];
  return (
    <>
      <p className="ds-lead">{g.lotsLead}</p>
      <Options hideLabel label={g.steps[3]} value={s.mix ? "mixed" : "together"} onChange={(v) => change(() => ({ mix: v === "mixed" }))}
        options={[{ value: "together", label: g.together, sub: g.togetherSub }, { value: "mixed", label: g.mixed, sub: g.mixedSub }]} />
      <ul role="list" className="ds-group" style={{ marginBottom: 14 }}>
        <li className="ds-row">
          <span style={{ flex: 1 }}>
            <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{g.max}</span>
            <span className="ds-row-sub">{g.maxSub}</span>
          </span>
          <Stepper label={g.max} value={plan.maxPerTable} min={4} max={RECT_MAX} onChange={(n) => changePlan(() => ({ maxPerTable: n }))} />
        </li>
      </ul>
      {lost.length > 0 && (
        <Note action={<Link href={seatingHref.guide(0)} className="ds-link">{g.sort}</Link>}>
          {anyGroup ? g.lotsUngrouped(lost.length) : g.lotsNoGroups}
        </Note>
      )}
      {started.length > 0 && (
        <section style={{ margin: "18px 0 0" }}>
          <h2 className="ds-h2">{g.already(started.reduce((n, x) => n + here(seatedAt(x)).length, 0))}</h2>
          <p className="ds-quiet" style={{ margin: "-4px 2px 10px" }}>
            {free.length > 0 && free.length < started.length
              ? g.alreadySome(names(started.filter((x) => !isFree(x.id)).map((x) => x.id)), names(s.released))
              : g.alreadyAt(names(started.map((x) => x.id)))}
          </p>
          <Options hideLabel label={g.keepAll} value={!free.length ? "keep" : free.length === started.length ? "free" : null}
            onChange={(v) => change(() => ({ released: v === "free" ? started.map((x) => x.id) : [] }))}
            options={[{ value: "keep", label: g.keepAll, sub: g.keepAllSub }, { value: "free", label: g.releaseAll, sub: g.releaseAllSub }]} />
        </section>
      )}
      <h2 className="ds-h2">{g.lots(lots.length)}</h2>
      <ul role="list" className="ds-group">
        {lots.map((l, i) => {
          const stay = here(l.ids).filter((id) => keptIn(l).includes(id));
          const added = here(l.ids).filter((id) => !stay.includes(id));
          return (
            <OpenRow
              key={l.tableId ?? l.ids[0]}
              title={title(l, i)}
              onClick={() => setOpened(i)}
              end={<b className="ds-num">{here(l.ids).length}</b>}
              sub={
                <>
                  {l.tableId && stay.length > 0 && (
                    <>
                      <span style={{ display: "flex", gap: 5, alignItems: "center" }}><Icon name="lock" size={14} />{g.keptAt(tableOf(l)!.name)}</span>
                      <span style={{ display: "block", color: "var(--ds-ink-2)", fontSize: 14.5 }}>{list(stay)}</span>
                      {added.length > 0 && <span style={{ display: "block", marginTop: 4 }}>{g.addedBy}</span>}
                    </>
                  )}
                  <span style={{ display: "block", color: "var(--ds-ink-2)", fontSize: 14.5 }}>{list(added)}</span>
                  {lotClash(l.ids, l.ids, plan.wishes) && <span className="ds-row-sub ds-why is-warn">{g.lotClash}</span>}
                  {!l.tableId && here(l.ids).length > plan.maxPerTable && <span className="ds-row-sub ds-why is-warn">{g.lotOver(plan.maxPerTable)}</span>}
                </>
              }
            />
          );
        })}
      </ul>

      {lot && !moving && (
        <Sheet title={title(lot, opened!)} onClose={close}>
          {lot.tableId && here(kept).length > 0 && (
            <>
              <h3 className="ds-h2">{g.keptAt(tableOf(lot)!.name)}</h3>
              <p style={{ margin: "0 2px 10px", fontSize: 14.5 }}>{here(kept).map(name).join(", ")}</p>
              {isFree(lot.tableId) ? <p className="ds-quiet">{g.lockedChairs}</p> : (
                <>
                  <button type="button" className="ds-btn is-ghost" style={{ width: "100%" }} onClick={() => {
                    change((x) => ({ released: [...x.released, lot.tableId!] }), g.released(tableOf(lot)!.name));
                    close();
                  }}>{g.release}</button>
                  <p className="ds-hint">{g.releaseSub}</p>
                </>
              )}
            </>
          )}
          <h3 className="ds-h2">{g.move}</h3>
          <ul role="list" className="ds-group" style={{ marginBottom: 14 }}>
            {households(people, lot.ids.filter((id) => !kept.includes(id))).map((ids) => (
              <OpenRow key={ids[0]} title={ids.map((id) => people.get(id)!.fullName).join(", ")} sub={isCouple(ids[0]) ? t.couple : (people.get(ids[0])!.groups.join(", ") || t.noGroup)}
                onClick={() => setMoving({ from: opened!, ids, all: ids, whole: false })} />
            ))}
            {lot.ids.every((id) => kept.includes(id)) && <li className="ds-row"><span className="ds-row-sub">{g.noMove}</span></li>}
          </ul>
          {!lot.tableId && lots.length > 1 && (
            <button type="button" className="ds-btn is-ghost" style={{ width: "100%" }} onClick={() => setMoving({ from: opened!, ids: lot.ids, all: lot.ids, whole: true })}>{g.merge}</button>
          )}
        </Sheet>
      )}
      {moving && (
        <Sheet title={moving.whole ? g.mergeWith : g.moveWith(who(moving.ids, name, t.people, t.names))} onClose={close}>
          {!moving.whole && moving.all.length > 1 && (
            <>
              <p className="ds-quiet" style={{ margin: "0 2px 8px" }}>{g.whoMoves}</p>
              <div className="ds-chips">
                {moving.all.map((id) => {
                  const on = moving.ids.includes(id);
                  return (
                    <button key={id} type="button" className="ds-chip" aria-pressed={on} disabled={on && moving.ids.length === 1}
                      onClick={() => setMoving({ ...moving, ids: moving.all.filter((x) => (x === id ? !on : moving.ids.includes(x))) })}>
                      {name(id)}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <ul role="list" className="ds-group">
            {lots.map((l, i) => {
              if (i === moving.from) return null;
              const total = l.ids.length + moving.ids.length;
              const limit = tableOf(l)?.shape === "round" ? ROUND_MAX : RECT_MAX;
              return (
                <OpenRow
                  key={l.tableId ?? l.ids[0]}
                  title={title(l, i)}
                  disabled={total > limit}
                  onClick={() => put(moving, i)}
                  end={<span className="ds-row-sub ds-num">{g.together2(total)}</span>}
                  sub={
                    <>
                      {l.ids.slice(0, 5).map(name).join(", ")}{l.ids.length > 5 && "…"}
                      {lotClash(moving.ids, l.ids, plan.wishes) ? <span className="ds-row-sub ds-why is-warn">{t.guest.tag.apart}</span>
                        : lotWishes(moving.ids, l.ids, plan.wishes) > 0 && <span className="ds-row-sub ds-why">{t.guest.tag.near}</span>}
                    </>
                  }
                />
              );
            })}
            {!moving.whole && <OpenRow title={g.newLot} end={<span />} onClick={() => put(moving, null)} />}
          </ul>
        </Sheet>
      )}
    </>
  );
}

/** Step 5: a table for each group of people. */
export function FitStep() {
  const { t, plan, people, s, change } = useSeating();
  const g = t.guide;
  const { lots, key } = useLots();
  const { title, summary } = useLotText();
  // Reached directly (a reload): the lots have no table yet.
  const fitted = useMemo(() => fitLots(lots, plan, s.released), [lots, plan, s.released]);
  const set = (next: SeatLot[]) => change(() => ({ lots: next, lotsKey: key }));
  const edit = (i: number, l: SeatLot) => set(fitted.map((x, j) => (j === i ? l : x)));

  const cap = (l: SeatLot) => l.capacity!;
  const chairs = fitted.reduce((n, l) => n + cap(l), 0);
  const persons = fitted.flatMap((l) => l.ids).filter((id) => people.get(id)?.status !== "declined").length;
  const shapes = new Set(fitted.map((l) => l.shape));
  const equal = (l: SeatLot) => Math.max(l.ids.length, Math.min(plan.maxPerTable, l.shape === "round" ? ROUND_MAX : RECT_MAX));
  const same = fitted.every((l) => cap(l) === equal(l));
  const tight = !same && fitted.every((l) => cap(l) === l.ids.length);
  const empty = plan.tables.filter((x) => !x.isHead && !keptAt(x, s.released).length && !fitted.some((l) => l.emptyTableId === x.id)).length;
  return (
    <>
      <p className="ds-lead">{g.tablesLead(t.tables(fitted.length), t.chairs(chairs), t.people(persons))}</p>
      <Options label={g.allShapes} value={shapes.size === 1 ? fitted[0].shape! : null} onChange={(v) => set(fitted.map((l) => reshapeLot(l, v)))}
        options={[{ value: "round", label: g.allRound }, { value: "rect", label: g.allRect }]} />
      <Options label={g.perTable} value={same ? "same" : tight ? "tight" : null}
        onChange={(v) => set(fitted.map((l) => ({ ...l, capacity: v === "same" ? equal(l) : l.ids.length })))}
        options={[{ value: "same", label: g.allSame, sub: t.chairs(plan.maxPerTable) }, { value: "tight", label: g.tight, sub: g.tightSub }]} />
      <ul role="list" className="ds-group">
        {fitted.map((l, i) => {
          const table = plan.tables.find((x) => x.id === (l.tableId ?? l.emptyTableId));
          const label = table?.name ?? g.newTable;
          const drawn = createTable({ tables: [], elements: [] }, { id: "", name: "", capacity: cap(l), shape: l.shape, x: 0, y: 0 });
          const absent = l.ids.filter((id) => people.get(id)?.status === "declined").length;
          return (
            <li key={l.tableId ?? l.ids[0]} style={{ padding: "12px 16px" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <span style={{ width: 58, flexShrink: 0 }}><MiniTable table={{ ...drawn, seats: drawn.seats.map((_, k) => l.ids[k] ?? null) }} box={56} /></span>
                <span>
                  <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{label}</span>
                  <span className="ds-row-sub">{summary(l)}{absent > 0 && `, ${g.absent(absent)}`}</span>
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                {l.ids.length > ROUND_MAX ? <span /> : (
                  <button type="button" className="ds-link" style={{ minHeight: 44 }} onClick={() => edit(i, reshapeLot(l, l.shape === "round" ? "rect" : "round"))}>
                    {l.shape === "round" ? g.makeRect : g.makeRound}
                  </button>
                )}
                <Stepper label={`${t.form.count}, ${table ? label : title(l, i)}`} value={cap(l)} min={l.ids.length} max={l.shape === "round" ? ROUND_MAX : RECT_MAX} onChange={(n) => edit(i, { ...l, capacity: n })} />
              </div>
            </li>
          );
        })}
      </ul>
      {empty > 0 && <p className="ds-hint">{g.leftEmpty(empty)}</p>}
    </>
  );
}
