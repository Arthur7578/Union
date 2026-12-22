"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ROOM, ROOM_ELEMENT_SIZE, freeSpot, roomIssue, roomPaths, seatedAt, tableSize, type RoomElementKind, type SeatingPlan,
} from "@union/shared";
import { TopBar } from "./TopBar";
import { seatingHref, useSeating } from "./context";
import { TableForm } from "./TableForm";
import { Icon, MiniTable } from "./ui";

const KINDS = Object.keys(ROOM_ELEMENT_SIZE) as RoomElementKind[];
type Item = { type: "table" | "element"; id: string };
const same = (a: Item | null, b: Item) => a?.type === b.type && a.id === b.id;

const patchItem = (plan: SeatingPlan, item: Item, patch: { x?: number; y?: number; rotation?: number }): Partial<SeatingPlan> =>
  item.type === "table"
    ? { tables: plan.tables.map((t) => (t.id === item.id ? { ...t, ...patch } : t)) }
    : { elements: plan.elements.map((e) => (e.id === item.id ? { ...e, ...patch } : e)) };
const clamp = (v: number) => Math.round(Math.max(4, Math.min(96, v)) * 10) / 10;

/** The room as a simple sketch: tables, what is around, and where people walk. */
export function RoomView() {
  const { t, plan, changePlan } = useSeating();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [paths, setPaths] = useState(true);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<Item | null>(null);
  const [form, setForm] = useState<string | null>(null);
  /** Where the dragged item is, before it is dropped. */
  const [drag, setDrag] = useState<{ item: Item; x: number; y: number } | null>(null);
  const grab = useRef<{ item: Item; pointer: number; x: number; y: number; from: { x: number; y: number } } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setScale(e.contentRect.width / ROOM.width));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const shown = drag ? { ...plan, ...patchItem(plan, drag.item, drag) } : plan;
  const issues = shown.tables.flatMap((x) => {
    const issue = roomIssue(x, shown.elements);
    return issue ? [{ table: x, issue }] : [];
  });
  const pickedTable = picked?.type === "table" ? plan.tables.find((x) => x.id === picked.id) : undefined;
  const pickedElement = picked?.type === "element" ? plan.elements.find((x) => x.id === picked.id) : undefined;
  const target = pickedTable ?? pickedElement;

  const handlers = (item: Item, at: { x: number; y: number }) => ({
    onPointerDown: (e: React.PointerEvent) => {
      dragged.current = false;
      if (!editing || e.button) return;
      grab.current = { item, pointer: e.pointerId, x: e.clientX, y: e.clientY, from: at };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const g = grab.current;
      if (!g || g.pointer !== e.pointerId) return;
      const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
      if (!dragged.current && Math.hypot(dx, dy) < 8) return;
      dragged.current = true;
      setDrag({ item: g.item, x: clamp(g.from.x + (dx / (ROOM.width * scale)) * 100), y: clamp(g.from.y + (dy / (ROOM.height * scale)) * 100) });
    },
    onPointerUp: () => {
      grab.current = null;
      if (!drag) return;
      const { item: moved, x, y } = drag;
      setDrag(null);
      setPicked(moved);
      changePlan((p) => patchItem(p, moved, { x, y }), t.room.moved);
    },
    onPointerCancel: () => {
      grab.current = null;
      setDrag(null);
    },
    onClick: () => {
      if (dragged.current) dragged.current = false;
      else if (editing) setPicked(same(picked, item) ? null : item);
      else if (item.type === "table") router.push(seatingHref.table(item.id));
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -1.5], ArrowDown: [0, 1.5] }[e.key];
      if (!editing || !step) return;
      e.preventDefault();
      setPicked(item);
      changePlan((p) => patchItem(p, item, { x: clamp(at.x + step[0]), y: clamp(at.y + step[1]) }));
    },
  });

  return (
    <>
      <TopBar current="room" />
      <div className="ds-heading-row" style={{ marginTop: 0 }}>
        <button type="button" className="ds-chip" aria-pressed={paths} onClick={() => setPaths(!paths)}>{t.room.paths}</button>
        <button type="button" className={`ds-btn${editing ? "" : " is-ghost"}`} onClick={() => {
          setEditing(!editing);
          setPicked(null);
        }}>
          {!editing && <Icon name="edit" size={17} />}
          {editing ? t.room.done : t.room.edit}
        </button>
      </div>
      {editing && (
        <div className="ds-chips" role="group" aria-label={t.room.addLabel}>
          {KINDS.map((kind) => (
            <button key={kind} type="button" className="ds-chip" onClick={() => {
              const id = crypto.randomUUID();
              changePlan((p) => ({ elements: [...p.elements, { id, kind, rotation: 0, ...freeSpot(p) }] }), t.room.added(t.room.elements[kind]));
              setPicked({ type: "element", id });
            }}>
              + {t.room.elements[kind]}
            </button>
          ))}
        </div>
      )}
      <div className="ds-split">
        <div>
          <div className={`ds-room${editing ? " is-editing" : ""}`} ref={box} style={{ height: ROOM.height * scale }}>
            {paths && (
              <svg width="100%" height="100%" viewBox={`0 0 ${ROOM.width} ${ROOM.height}`} aria-hidden>
                {roomPaths(shown.elements).map((p) => <path key={p.to.id} className="ds-room-path" d={`M${p.from.join(" ")}L${p.end.join(" ")}`} />)}
              </svg>
            )}
            {shown.elements.map((e) => {
              const [w, h] = ROOM_ELEMENT_SIZE[e.kind];
              const label = t.room.elements[e.kind];
              const cls = `ds-room-element${e.kind === "entrance" || e.kind === "exit" ? " is-door" : ""}${editing && same(picked, { type: "element", id: e.id }) ? " is-picked" : ""}`;
              const style = { position: "absolute" as const, left: `${e.x}%`, top: `${e.y}%`, width: w * scale, height: h * scale, fontSize: 13, fontWeight: 600, textAlign: "center" as const, lineHeight: 1.1, transform: `translate(-50%, -50%) rotate(${e.rotation}deg)` };
              const inner = <span style={{ transform: `rotate(${-e.rotation}deg)` }}>{label}</span>;
              return editing ? (
                <button key={e.id} type="button" className={cls} style={style} aria-pressed={same(picked, { type: "element", id: e.id })} {...handlers({ type: "element", id: e.id }, e)}>{inner}</button>
              ) : (
                <div key={e.id} className={cls} style={style}>{inner}</div>
              );
            })}
            {shown.tables.map((x) => {
              const item: Item = { type: "table", id: x.id };
              const [w, h] = tableSize(x);
              // A turned table is less tall than its box: bring the name closer.
              const lift = x.shape === "rect" ? Math.min(0, -((h - w) / 2) * Math.abs(Math.sin((x.rotation * Math.PI) / 180))) * scale : 0;
              return (
                <button
                  key={x.id}
                  type="button"
                  className={editing && same(picked, item) ? "is-picked" : undefined}
                  style={{ left: `${x.x}%`, top: `${x.y}%`, transform: "translate(-50%, -50%)", zIndex: drag && same(drag.item, item) ? 5 : 1 }}
                  aria-label={t.home.tableCard(x.name, seatedAt(x).length, x.seats.length)}
                  aria-pressed={editing ? same(picked, item) : undefined}
                  {...handlers(item, x)}
                >
                  <MiniTable table={x} scale={scale} />
                  <span className={issues.some((i) => i.table.id === x.id) ? "is-badly" : undefined} style={{ display: "block", marginTop: lift }}>
                    {x.name} <span className="ds-num">{seatedAt(x).length}/{x.seats.length}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="ds-quiet" style={{ margin: "12px 2px" }}>{editing ? t.room.hintEdit : t.room.hint}</p>
        </div>
        <div>
          {issues.length > 0 && (
            <>
              <h2 className="ds-h2">{t.room.badly}</h2>
              <ul role="list" className="ds-group">
                {issues.map(({ table, issue }) => (
                  <li key={table.id} className="ds-row">
                    <span>
                      <span className="ds-row-title">{table.name}</span>
                      <span className="ds-row-sub ds-why is-warn">{t.room.issue(issue)}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="ds-quiet" style={{ margin: "10px 2px 0", fontSize: 13.5 }}>{t.room.estimate}</p>
            </>
          )}
        </div>
      </div>
      {editing && picked && target && (
        <div className="ds-dock" role="group" aria-label={t.room.selected(pickedTable?.name ?? t.room.elements[pickedElement!.kind])}>
          {([-15, 15] as const).map((d) => (
            <button key={d} type="button" className="ds-btn is-ghost" aria-label={d < 0 ? t.room.turnLeft : t.room.turnRight}
              onClick={() => changePlan((p) => patchItem(p, picked, { rotation: (target.rotation + d + 360) % 360 }))}>
              <Icon name={d < 0 ? "turnLeft" : "turnRight"} />
            </button>
          ))}
          {pickedTable ? (
            <button type="button" className="ds-btn" onClick={() => setForm(pickedTable.id)}>{t.room.editTable}</button>
          ) : (
            <button type="button" className="ds-btn is-ghost" style={{ color: "var(--ds-danger)" }} onClick={() => {
              changePlan((p) => ({ elements: p.elements.filter((e) => e.id !== picked.id) }), t.room.removed(t.room.elements[pickedElement!.kind]));
              setPicked(null);
            }}>
              {t.room.remove}
            </button>
          )}
        </div>
      )}
      {form && <TableForm table={plan.tables.find((x) => x.id === form)} onClose={() => setForm(null)} />}
    </>
  );
}
