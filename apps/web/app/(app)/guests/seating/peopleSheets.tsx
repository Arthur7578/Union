"use client";

import React, { useState } from "react";
import {
  facingChair, findSeat, freeChairs, hasWish, households, isCouple, nextChair, previousChair, sameGroup,
  seatAt, seatReason, toSeat, vacate, type SeatTable, type SeatingPlan, type People, type WishKind,
} from "@union/shared";
import { useSeating } from "./context";
import { CheckRow, Icon, Note, OpenRow, Sheet, Why } from "./ui";

const matches = (query: string, ...names: string[]) => {
  const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return names.some((n) => plain(n).includes(plain(query.trim())));
};

/** The strongest reason among people placed together; a "keep apart" wins. */
function bestReason(ids: readonly string[], table: SeatTable, people: People, plan: SeatingPlan) {
  const all = ids.map((id) => seatReason(id, table, null, people, plan.wishes));
  return all.find((r) => r.weight < 0) ?? all.sort((a, b) => b.weight - a.weight)[0];
}

/** Moves people to a table, Union choosing the chairs. */
export function placeAt(plan: SeatingPlan, ids: readonly string[], tableId: string, people: People): Partial<SeatingPlan> {
  const tables = vacate(plan.tables, ids);
  return { tables: tables.map((x) => (x.id === tableId ? seatAt(x, ids, people, plan.wishes) : x)) };
}

/** People to seat, by group, households ticked as one. For a table when one is
 *  given; otherwise the table is chosen next. */
export function PickSheet({ table, onClose, onChoose }: { table: SeatTable | null; onClose: () => void; onChoose?: (ids: string[]) => void }) {
  const { t, plan, people, name, changePlan } = useSeating();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const waiting = toSeat(plan, people);
  const homes = households(people, waiting);
  const groupsOf = (ids: string[]) => {
    if (isCouple(ids[0])) return [t.couple];
    const own = [...new Set(ids.flatMap((id) => people.get(id)!.groups))];
    return own.length ? own : [t.noGroup];
  };
  const groups = [...new Set(homes.flatMap(groupsOf))];
  const shown = homes.filter((ids) => (!group || groupsOf(ids).includes(group)) && (!query || ids.some((id) => matches(query, people.get(id)!.fullName))));

  // Whole households only, the largest first, as long as they fit.
  const room = table ? freeChairs(table) : Infinity;
  const fitting: string[] = [];
  for (const ids of households(people, picked).sort((a, b) => b.length - a.length)) if (ids.length <= room - fitting.length) fitting.push(...ids);

  const label = !picked.length ? t.pick.choose
    : !table ? t.pick.chooseTable(picked.length)
    : !fitting.length ? t.pick.short(picked.length - room)
    : fitting.length < picked.length ? t.pick.some(fitting.length, picked.length)
    : t.pick.seat(picked.length);
  const submit = () => {
    if (!table) return onChoose?.(picked);
    changePlan((p) => placeAt(p, fitting, table.id, people), t.pick.seated(who(fitting, name, t.people), table.name));
    onClose();
  };
  return (
    <Sheet
      title={table ? t.pick.titleTable(table.name) : t.pick.titleAll(waiting.length)}
      onClose={onClose}
      footer={<button type="button" className="ds-btn" disabled={!fitting.length} onClick={submit}>{label}</button>}
    >
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.pick.search} aria-label={t.pick.search} style={{ marginBottom: 12 }} />
      {groups.length > 1 && (
        <div className="ds-chips">
          {groups.map((g) => (
            <button key={g} type="button" className="ds-chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>{g}</button>
          ))}
        </div>
      )}
      {groups.map((g) => {
        const rows = shown.filter((ids) => (group ? g === group : groupsOf(ids)[0] === g));
        return rows.length > 0 && (
          <section key={g}>
            <h3 className="ds-h2">{g}</h3>
            <ul role="list" className="ds-group">
              {rows.map((ids) => {
                const on = ids.every((id) => picked.includes(id));
                const why = table && bestReason(ids, table, people, plan);
                return (
                  <CheckRow
                    key={ids[0]}
                    title={ids.map((id) => people.get(id)!.fullName).join(", ")}
                    sub={<>{ids.length > 1 ? t.pick.household(ids.length, ids.some((id) => people.get(id)!.isChild)) : t.pick.one}{why && <Why {...why} />}</>}
                    on={on}
                    onToggle={() => setPicked(on ? picked.filter((id) => !ids.includes(id)) : [...picked, ...ids])}
                  />
                );
              })}
            </ul>
          </section>
        );
      })}
      {!shown.length && <p className="ds-quiet">{t.pick.none}</p>}
    </Sheet>
  );
}

/** "Ana and Ben", or "5 people". */
export const who = (ids: readonly string[], name: (id: string) => string, count: (n: number) => string, and?: (names: string[]) => string) =>
  ids.length < 3 ? (and ?? ((n: string[]) => n.join(" + ")))(ids.map(name)) : count(ids.length);

/** Which table for these people: those that suit them first. */
export function MoveSheet({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { t, plan, people, name, changePlan } = useSeating();
  const label = who(ids, name, t.people, t.names);
  const options = plan.tables
    .map((table) => ({ table, why: bestReason(ids, table, people, plan) }))
    .sort((a, b) => b.why.weight - a.why.weight);
  return (
    <Sheet title={t.pick.whereTitle(label)} onClose={onClose}>
      <ul role="list" className="ds-group">
        {options.map(({ table, why }) => (
          <OpenRow
            key={table.id}
            title={table.name}
            sub={<>{t.freeChairs(freeChairs(table))}<Why {...why} /></>}
            disabled={freeChairs(table) < ids.length || ids.every((id) => table.seats.includes(id))}
            onClick={() => {
              changePlan((p) => placeAt(p, ids, table.id, people), t.pick.seated(label, table.name));
              onClose();
            }}
          />
        ))}
      </ul>
    </Sheet>
  );
}

const chairName = (t: ReturnType<typeof useSeating>["t"], table: SeatTable, i: number | null, name: (id: string) => string, end: string) => {
  if (i == null) return end;
  const id = table.seats[i];
  return id ? name(id) : t.seat.empty;
};

/** Who for one empty chair: the neighbours, then people by how well they fit. */
export function SeatSheet({ table, seat, onClose }: { table: SeatTable; seat: number; onClose: () => void }) {
  const { t, plan, people, name, changePlan } = useSeating();
  const [query, setQuery] = useState("");
  const facing = facingChair(table, seat);
  const pool = query
    ? [...people.values()].filter((p) => p.status !== "declined" && !table.seats.includes(p.id) && matches(query, p.fullName)).map((p) => p.id)
    : toSeat(plan, people);
  const rated = pool.map((id) => ({ id, ...seatReason(id, table, seat, people, plan.wishes) })).sort((a, b) => b.weight - a.weight);
  const sections = [
    { title: t.seat.suggestions, sub: t.seat.suggestionsSub, rows: rated.filter((r) => r.weight > 0) },
    { title: t.seat.others, rows: rated.filter((r) => r.weight === 0) },
    { title: t.seat.avoid, rows: rated.filter((r) => r.weight < 0) },
  ];
  const sit = (id: string) => {
    changePlan(
      (p) => ({ tables: vacate(p.tables, [id]).map((x) => (x.id === table.id ? { ...x, seats: x.seats.map((s, i) => (i === seat ? id : s)) } : x)) }),
      t.table.onChair(name(id), seat + 1),
    );
    onClose();
  };
  const cell = (label: string, i: number | null) => (
    <div>
      <span className="ds-row-sub">{label}</span>
      <b>{chairName(t, table, i, name, t.seat.end)}</b>
    </div>
  );
  return (
    <Sheet title={t.seat.title} onClose={onClose}>
      <div className="ds-neighbours">
        {cell(t.seat.right, previousChair(table, seat))}
        <div>{t.seat.chair(seat + 1)}</div>
        {cell(t.seat.left, nextChair(table, seat))}
        {facing != null && cell(t.seat.facing, facing)}
      </div>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.seat.search} aria-label={t.seat.search} />
      {sections.map((s) => s.rows.length > 0 && (
        <section key={s.title}>
          <h3 className="ds-h2">{s.title}</h3>
          {s.sub && <p className="ds-quiet">{s.sub}</p>}
          <ul role="list" className="ds-group">
            {s.rows.map(({ id, reason, weight }) => {
              const p = people.get(id)!;
              const at = findSeat(plan.tables, id);
              const sub = [isCouple(id) ? "" : (p.groups.join(", ") || t.noGroup), p.status === "attending" ? "" : t.status[p.status], at ? t.seat.elsewhere(at.table.name) : ""].filter(Boolean).join(", ");
              return <OpenRow key={id} title={p.fullName} sub={<>{sub}<Why reason={reason} weight={weight} /></>} end={<span />} onClick={() => sit(id)} />;
            })}
          </ul>
        </section>
      ))}
      {!rated.length && <p className="ds-quiet" style={{ marginTop: 14 }}>{query ? t.pick.none : t.seat.none}</p>}
    </Sheet>
  );
}

/** Someone at a table: their neighbours, their wishes, and what to do. */
export function GuestSheet({ table, seat, onClose, onMove, onWish }: {
  table: SeatTable; seat: number; onClose: () => void; onMove: (id: string) => void; onWish: (kind: "near" | "apart", id: string) => void;
}) {
  const { t, plan, people, name, diets, changePlan } = useSeating();
  const [swapping, setSwapping] = useState(false);
  const id = table.seats[seat];
  const p = id ? people.get(id) : undefined;
  if (!id || !p) return null;
  const locked = table.locked[seat];
  const facing = facingChair(table, seat);

  const patch = (fn: (x: SeatTable) => SeatTable, message: string) => {
    changePlan((plan) => ({ tables: plan.tables.map((x) => (x.id === table.id ? fn(x) : x)) }), message);
    onClose();
  };
  const remove = () => {
    changePlan((plan) => ({ tables: vacate(plan.tables, [id]) }), p.status === "attending" ? t.guest.removed(p.name) : t.guest.freed(p.name));
    onClose();
  };
  const around = (label: string, i: number | null) => {
    const other = i == null ? null : table.seats[i];
    const o = other ? people.get(other) : undefined;
    const tag = !o ? null
      : p.partnerId === o.id ? <span className="ds-badge">{t.guest.tag.partner}</span>
      : hasWish(plan.wishes, "near", id, o.id) ? <span className="ds-badge">{t.guest.tag.near}</span>
      : hasWish(plan.wishes, "apart", id, o.id) ? <span className="ds-badge is-warn">{t.guest.tag.apart}</span>
      : p.household === o.household || p.relatives.includes(o.id) ? <span className="ds-badge">{t.guest.tag.family}</span>
      : sameGroup(p, o) ? <span className="ds-badge">{t.guest.tag.group}</span>
      : <span className="ds-row-sub">{t.guest.tag.other}</span>;
    return (
      <li className="ds-row">
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="ds-row-sub">{label}</span>
          <span className="ds-row-title">{chairName(t, table, i, name, t.guest.nobody)}</span>
        </span>
        {tag}
      </li>
    );
  };

  if (swapping)
    return (
      <Sheet title={t.guest.swap} onClose={onClose}>
        <ul role="list" className="ds-group">
          {table.seats.map((s, i) => i !== seat && (
            <OpenRow key={i} title={s ? name(s) : t.seat.empty} sub={t.seat.chair(i + 1)} end={<span />}
              onClick={() => patch((x) => swapChairs(x, seat, i), s ? t.table.swapped(p.name, name(s)) : t.table.onChair(p.name, i + 1))} />
          ))}
        </ul>
      </Sheet>
    );

  const wishesOf = (kind: WishKind) => plan.wishes.filter((w) => w.kind === kind && (w.a === id || w.b === id)).map((w) => name(w.a === id ? w.b : w.a));
  return (
    <Sheet title={p.fullName} onClose={onClose}>
      <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>
        {[isCouple(id) ? t.couple : (p.groups.join(", ") || t.noGroup), t.guest.chair(seat + 1), diets.get(id)].filter(Boolean).join(", ")}
      </p>
      {p.status !== "attending" && <Note>{t.guest[p.status]}</Note>}
      {p.status === "declined" ? (
        <button type="button" className="ds-btn" style={{ width: "100%" }} onClick={remove}>{t.guest.freeChair}</button>
      ) : (
        <button type="button" className="ds-btn is-ghost" style={{ width: "100%" }}
          onClick={() => patch((x) => ({ ...x, locked: x.locked.map((l, i) => (i === seat ? !l : l)) }), locked ? t.guest.unlocked : t.guest.locked)}>
          <Icon name={locked ? "unlock" : "lock"} />
          {locked ? t.guest.unlock : t.guest.lock}
        </button>
      )}
      <h3 className="ds-h2">{t.guest.around}</h3>
      <ul role="list" className="ds-group">
        {around(t.seat.left, nextChair(table, seat))}
        {around(t.seat.right, previousChair(table, seat))}
        {facing != null && around(t.seat.facing, facing)}
        <OpenRow title={t.guest.swap} onClick={() => setSwapping(true)} />
      </ul>
      {!isCouple(id) && (
        <>
          <h3 className="ds-h2">{t.guest.wishes}</h3>
          <ul role="list" className="ds-group">
            {wishesOf("near").map((n) => <li key={`n${n}`} className="ds-row">{t.guest.nearOf} <b>{n}</b></li>)}
            {wishesOf("apart").map((n) => <li key={`a${n}`} className="ds-row">{t.guest.apartOf} <b>{n}</b></li>)}
            <OpenRow title={t.guest.addNear} onClick={() => onWish("near", id)} />
            <OpenRow title={t.guest.addApart} onClick={() => onWish("apart", id)} />
            <OpenRow title={t.guest.record} href={`/guests/${id}`} />
          </ul>
        </>
      )}
      {p.status !== "declined" && (
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button type="button" className="ds-btn is-ghost" style={{ flex: 1 }} onClick={() => onMove(id)}>{t.guest.move}</button>
          <button type="button" className="ds-btn is-ghost" style={{ flex: 1 }} onClick={remove}>{t.guest.remove}</button>
        </div>
      )}
    </Sheet>
  );
}

/** Two chairs trade their occupants; a lock follows its person. */
export function swapChairs(t: SeatTable, i: number, j: number): SeatTable {
  const at = (k: number) => (k === i ? j : k === j ? i : k);
  return { ...t, seats: t.seats.map((_, k) => t.seats[at(k)]), locked: t.locked.map((_, k) => t.locked[at(k)]) };
}

/** A wish between two guests: pick the first unless known, then the other. */
export function WishSheet({ kind, from, onClose }: { kind: "near" | "apart"; from?: string; onClose: () => void }) {
  const { t, people, name, changePlan } = useSeating();
  const [first, setFirst] = useState(from ?? null);
  const [query, setQuery] = useState("");
  const options = [...people.values()]
    .filter((p) => !isCouple(p.id) && p.status !== "declined" && p.id !== first && (!first || people.get(first)?.partnerId !== p.id) && (!query || matches(query, p.fullName)))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
  const title = !first ? (kind === "near" ? t.wishes.pickNear : t.wishes.pickApart) : kind === "near" ? t.wishes.nearWith(name(first)) : t.wishes.apartWith(name(first));
  const pick = (id: string) => {
    if (!first) {
      setFirst(id);
      setQuery("");
      return;
    }
    // One wish per pair: the new one replaces the old.
    changePlan((p) => ({ wishes: [...p.wishes.filter((w) => !([w.a, w.b].includes(first) && [w.a, w.b].includes(id))), { a: first, b: id, kind }] }), t.wishes.added);
    onClose();
  };
  return (
    <Sheet title={title} onClose={onClose}>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.pick.search} aria-label={t.pick.search} style={{ marginBottom: 12 }} />
      <ul role="list" className="ds-group">
        {options.map((p) => <OpenRow key={p.id} title={p.fullName} sub={p.groups.join(", ") || t.noGroup} end={<span />} onClick={() => pick(p.id)} />)}
      </ul>
      {!options.length && <p className="ds-quiet">{t.pick.none}</p>}
    </Sheet>
  );
}

