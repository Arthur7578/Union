"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  chairRows, chairsOf, freeChairs, hasWish, nextChair, previousChair, type People, type SeatTable, type SeatWish,
} from "@union/shared";
import { useSeating } from "./context";
import { Icon } from "./ui";

export type LinkKind = "partnerNear" | "partnerFar" | "nearNear" | "nearFar" | "apart";

/** What ties people at this table: couples and wishes. */
export function linksOf(t: SeatTable, people: People, wishes: readonly SeatWish[]) {
  const out: { i: number; j: number; kind: LinkKind; beside: boolean }[] = [];
  t.seats.forEach((a, i) =>
    t.seats.forEach((b, j) => {
      if (j <= i || !a || !b) return;
      const beside = nextChair(t, i) === j || previousChair(t, i) === j;
      const kind: LinkKind | null =
        people.get(a)?.partnerId === b ? (beside ? "partnerNear" : "partnerFar")
        : hasWish(wishes, "apart", a, b) ? "apart"
        : hasWish(wishes, "near", a, b) ? (beside ? "nearNear" : "nearFar")
        : null;
      if (kind) out.push({ i, j, kind, beside });
    }),
  );
  return out;
}

const ROW = 62;

/** Where each chair is drawn, and how tall the drawing is. */
function geometry(t: SeatTable, width: number) {
  const c = width / 2;
  if (t.shape === "round") {
    const r = c - 44;
    const spots = t.seats.map((_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / t.seats.length;
      return [c + r * Math.cos(a), c - 14 + r * Math.sin(a)] as const;
    });
    const top = c - 88;
    return { spots, height: width - 14, centre: [c, c - 14] as const, top: { left: c - top, top: c - 14 - top, width: 2 * top, height: 2 * top } };
  }
  const ends = t.ends && !t.oneSide && t.seats.length > 3;
  const y0 = ends ? 96 : 44;
  const shift = t.oneSide ? -34 : 0;
  const long = chairRows(t) * ROW;
  const spots = chairsOf(t).map((s) =>
    s.side === "top" ? ([c, 28] as const)
    : s.side === "bottom" ? ([c, y0 + long + 6] as const)
    : ([s.side === "right" ? c + 112 + shift : c - 112, y0 + s.row * ROW] as const),
  );
  return {
    spots, height: long + (ends ? 132 : 26), centre: [c, 44 + long / 2] as const,
    top: { left: c - 62 + shift, top: ends ? 62 : 12, width: 124, height: long + 2 },
  };
}

function linkPath([x1, y1]: readonly [number, number], [x2, y2]: readonly [number, number], [cx, cy]: readonly [number, number], beside: boolean) {
  if (beside) return `M${x1} ${y1}L${x2} ${y2}`;
  // Bend towards the middle, or around it when the line would cross the name.
  const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
  let [qx, qy] = [mx + (cx - mx) * 0.2, my + (cy - my) * 0.2];
  if (Math.hypot(mx - cx, my - cy) < 30) {
    const l = Math.hypot(x2 - x1, y2 - y1);
    [qx, qy] = [mx + ((y2 - y1) / l) * 70, my - ((x2 - x1) / l) * 70];
  }
  return `M${x1} ${y1}Q${qx} ${qy} ${x2} ${y2}`;
}

type Drag = { from: number; pointer: number; x: number; y: number; on: boolean; over: number | null };

/**
 * A table and its chairs. A name dragged onto another chair swaps the two; a
 * tap (or Enter) opens the chair. Without `onSwap` it is a picture.
 */
export function Stage({ table: t, moved, onTap, onSwap }: { table: SeatTable; moved?: ReadonlySet<string>; onTap?: (i: number) => void; onSwap?: (i: number, j: number) => void }) {
  const { t: text, plan, people, name, detail, status } = useSeating();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(374);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const [over, setOver] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const g = geometry(t, width);
  const links = linksOf(t, people, plan.wishes);
  const small = t.shape === "round" && t.seats.length > 10;

  const down = (e: React.PointerEvent, i: number) => {
    dragged.current = false;
    if (!onSwap || e.button || t.seats[i] == null) return;
    drag.current = { from: i, pointer: e.pointerId, x: e.clientX, y: e.clientY, on: false, over: null };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const [x, y] = [e.clientX - d.x, e.clientY - d.y];
    // Eight pixels before it counts as a drag, so a tap stays a tap.
    if (!d.on && Math.hypot(x, y) < 8) return;
    if (!d.on) {
      d.on = true;
      dragged.current = true;
      setHeld(d.from);
    }
    setOffset({ x, y });
    const frame = box.current!.getBoundingClientRect();
    const [px, py] = [e.clientX - frame.left, e.clientY - frame.top];
    let near: number | null = null;
    g.spots.forEach(([sx, sy], i) => {
      if (i !== d.from && Math.abs(px - sx) < 40 && Math.abs(py - sy) < 28) near = i;
    });
    d.over = near;
    setOver(near);
  };
  const up = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    setHeld(null);
    setOver(null);
    setOffset({ x: 0, y: 0 });
    if (d.on && d.over != null && !cancelled) onSwap?.(d.from, d.over);
  };

  return (
    <div className="ds-stage" ref={box} style={{ height: g.height }}>
      <div className={`ds-table-top${t.shape === "round" ? " is-round" : ""}`} style={g.top}>
        <div>
          <b>{t.name}</b>
          <span className="ds-row-sub">{text.freeChairs(freeChairs(t))}</span>
        </div>
      </div>
      <svg aria-hidden>
        {links.map((l) => (
          <path
            key={`${l.i}-${l.j}`}
            className={l.kind === "apart" ? "ds-link-apart" : l.kind.startsWith("partner") ? "ds-link-partner" : "ds-link-near"}
            d={linkPath(g.spots[l.i], g.spots[l.j], g.centre, l.beside)}
            strokeWidth={l.beside ? 7 : 5}
            strokeDasharray={l.kind === "apart" ? "1 10" : l.beside ? undefined : "9 9"}
          />
        ))}
      </svg>
      {t.seats.map((id, i) => {
        const [x, y] = g.spots[i];
        const st = id ? status(id) : null;
        const more = id ? detail(id) : "";
        const cls = [
          "ds-seat", small && "is-small", !id && "is-empty", (st === "maybe" || st === "pending") && "is-unsure", st === "declined" && "is-gone",
          id && moved?.has(id) && "is-moved", over === i && "is-over", held === i && "is-dragged",
        ].filter(Boolean).join(" ");
        return (
          <button
            // Keyed by person: when they change chair, the card travels there.
            key={id ?? `chair-${i}`}
            type="button"
            className={cls}
            disabled={!onTap}
            style={{ left: x, top: y, transform: held === i ? `translate(${offset.x}px, ${offset.y}px) scale(1.06)` : undefined }}
            aria-label={id ? text.table.chairTaken(i + 1, name(id), more, t.locked[i]) : text.table.chairFree(i + 1)}
            onPointerDown={(e) => down(e, i)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={(e) => up(e, true)}
            onClick={() => {
              if (!dragged.current) onTap?.(i);
              dragged.current = false;
            }}
          >
            {id ? <span>{name(id)}</span> : <Icon name="plus" size={18} />}
            {more && <>{" "}<small>{more}</small></>}
            {id && t.locked[i] && <i className="ds-seat-lock"><Icon name="lock" size={11} /></i>}
          </button>
        );
      })}
    </div>
  );
}
