"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { chairsOf, tableSize, type SeatReason, type SeatStatus, type SeatTable } from "@union/shared";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import { useSeating } from "./context";

export { Stepper } from "@/components/Stepper";

const PATHS = {
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  send: "M12 15V4M8 7.5L12 4l4 3.5M5 13v6h14v-6",
  lock: "M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 8 0v3",
  unlock: "M7 11h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 11V8a4 4 0 0 1 7.5-2",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  turnRight: "M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4",
  turnLeft: "M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4",
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0 }}>
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Head({ title, sub, back, right }: { title: string; sub?: string; back: string; right?: React.ReactNode }) {
  const { t } = useSeating();
  return (
    <header className="ds-header" style={{ alignItems: "center" }}>
      <Link href={back} className="ds-back" aria-label={t.back}>
        <ChevronLeft stroke="currentColor" />
      </Link>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1 className="ds-h1" style={{ fontSize: 27, overflowWrap: "anywhere" }}>{title}</h1>
        {sub && <div className="ds-row-sub ds-num">{sub}</div>}
      </div>
      {right}
    </header>
  );
}

/** Bottom sheet on a phone, centred on desktop. The native dialog keeps the
 *  focus inside, closes on Escape and gives the focus back. */
export function Sheet({ title, onClose, footer, children }: { title: string; onClose: () => void; footer?: React.ReactNode; children: React.ReactNode }) {
  const { t } = useSeating();
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // A layout effect: it closes the dialog while it is still in the page, which
  // is what gives the focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  // The same dialog can move on to another question: start at its top.
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [title]);
  return (
    <dialog
      ref={ref}
      className="ds ds-sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="ds-sheet-in">
        <div className="ds-sheet-head">
          <h2 className="ds-h2">{title}</h2>
          <button type="button" className="ds-back" onClick={onClose} aria-label={t.close}>
            <Icon name="close" />
          </button>
        </div>
        <div className="ds-sheet-body" ref={body}>{children}</div>
        {/* An open dialog covers the page and makes it inert, its messages included. */}
        <Notice />
        {footer && <div className="ds-sheet-foot">{footer}</div>}
      </div>
    </dialog>
  );
}

export function Options<T extends string>({ label, hideLabel, value, options, onChange }: {
  label: string; hideLabel?: boolean; value: T | null; options: { value: T; label: string; sub?: string; disabled?: boolean }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="ds-form-field" role="group" aria-label={label}>
      {!hideLabel && <span className="ds-label" aria-hidden>{label}</span>}
      <div className="ds-options">
        {options.map((o) => (
          <button key={o.value} type="button" className="ds-option" aria-pressed={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)}>
            <span>
              {o.label}
              {o.sub && <small>{o.sub}</small>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A row that opens something: a link, or a button. */
export function OpenRow({ title, sub, href, onClick, end, disabled }: {
  title: React.ReactNode; sub?: React.ReactNode; href?: string; onClick?: () => void; end?: React.ReactNode; disabled?: boolean;
}) {
  const inner = (
    <>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{title}</span>
        {sub && <span className="ds-row-sub">{sub}</span>}
      </span>
      {end ?? (
        <span className="ds-chev">
          <ChevronRight stroke="currentColor" />
        </span>
      )}
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className="ds-row">{inner}</Link>
      ) : (
        <button type="button" className="ds-row is-button" onClick={onClick} disabled={disabled}>{inner}</button>
      )}
    </li>
  );
}

/** `locked`: ticked for good, shown so that the list says everything it counts. */
export function CheckRow({ title, sub, on, onToggle, before, locked }: { title: React.ReactNode; sub?: React.ReactNode; on: boolean; onToggle?: () => void; before?: React.ReactNode; locked?: boolean }) {
  return (
    <li>
      <button type="button" className="ds-row is-button" aria-pressed={on} aria-disabled={locked} onClick={onToggle}>
        {before}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{title}</span>
          {sub && <span className="ds-row-sub">{sub}</span>}
        </span>
        <span className="ds-check" aria-hidden>
          <Icon name={locked ? "lock" : "check"} size={16} />
        </span>
      </button>
    </li>
  );
}

export function Note({ children, action, tone = "warn" }: { children: React.ReactNode; action?: React.ReactNode; tone?: "warn" | "good" }) {
  return (
    <div className={`ds-note${tone === "good" ? " is-good" : ""}`}>
      <div>{children}</div>
      {action}
    </div>
  );
}

export function Why({ reason, weight }: { reason: SeatReason | null; weight: number }) {
  const { t, name } = useSeating();
  if (!reason) return null;
  const text =
    reason.kind === "ownTable" ? t.reason.ownTable
    : reason.kind === "role" ? null
    : t.reason[reason.kind](name(reason.who)) + (reason.place ? t.reason[reason.place] : "");
  return text ? <span className={`ds-row-sub ds-why${weight < 0 ? " is-warn" : ""}`}>{text}</span> : null;
}

const dotClass: Record<SeatStatus, string> = { attending: "is-on", maybe: "is-unsure", pending: "is-unsure", declined: "is-gone" };

/** The table seen from above, chairs coloured by reply. Purely visual: what
 *  it shows is always written beside it. */
export function MiniTable({ table: t, box, scale = 1 }: { table: SeatTable; box?: number; scale?: number }) {
  const { status } = useSeating();
  const [w, h] = tableSize(t);
  const c = w / 2;
  const ends = t.ends && !t.oneSide;
  const k = box ? Math.min(1.15, box / Math.max(w, h)) : scale;
  return (
    <svg className="ds-mini" width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} aria-hidden style={box ? undefined : { transform: `rotate(${t.rotation}deg)` }}>
      {t.shape === "round" ? (
        <circle className="ds-mini-top" cx={c} cy={c} r={c - 13} />
      ) : (
        <rect className="ds-mini-top" x={c - 11} y={ends ? 13 : 3} width={22} height={h - (ends ? 26 : 6)} rx={4} />
      )}
      {chairsOf(t).map((chair, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / t.seats.length;
        const [x, y] =
          chair.side === "round"
            ? [c + (c - 6) * Math.cos(a), c + (c - 6) * Math.sin(a)]
            : [
                chair.side === "right" ? c + 18 : chair.side === "left" ? c - 18 : c,
                chair.side === "top" ? 6 : chair.side === "bottom" ? h - 6 : (ends ? 21.5 : 12.5) + chair.row * 13,
              ];
        const id = t.seats[i];
        // Rounded: server and browser may differ in the last decimals.
        return <circle key={i} className={`ds-mini-seat ${id ? dotClass[status(id)] : ""}`} cx={x.toFixed(2)} cy={y.toFixed(2)} r={4.5} />;
      })}
    </svg>
  );
}

export function Notice() {
  const { notice, undo, t } = useSeating();
  return (
    <div className="ds-toast-area" role="status">
      {notice && (
        <div className="ds-toast" key={notice.id}>
          <span>{notice.text}</span>
          {notice.undo && (
            <button type="button" onClick={undo}>{t.undo}</button>
          )}
        </div>
      )}
    </div>
  );
}
