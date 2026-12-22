"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ceremonyRows } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { updateWedding } from "@/lib/data";
import { Stepper } from "@/components/Stepper";
import { ChevronLeft } from "@/components/icons";
import { useGuests } from "../useGuests";

const LAYOUTS = [4, 5, 6, 7, 8];

/**
 * Guests › Hosting › Ceremony: how many chairs, in which rows, and which rows
 * are kept for close family. Nobody gets a seat of their own here (#175).
 */
export default function CeremonyPage() {
  const all = useT().seating;
  const t = all.ceremony;
  const { wedding, setWedding } = useWedding();
  const { guests } = useGuests(wedding?.id);
  const [failed, setFailed] = useState(false);
  if (!wedding) return null;

  const count = (...s: string[]) => (guests ?? []).filter((g) => s.includes(g.rsvps?.status ?? "pending")).length;
  const coming = count("attending");
  const unsure = count("maybe", "pending");
  const needed = coming + unsure;
  const per = wedding.ceremony_chairs_per_side;
  const { rows, installed, spare } = ceremonyRows(needed, per);
  const reserved = Math.min(wedding.ceremony_reserved_rows, rows);

  const save = async (chairs: number, kept: number) => {
    const before = wedding;
    // `ceremony_rows` (2 to 24) predates this page; the reserved rows must fit in it.
    const total = Math.max(2, Math.min(24, ceremonyRows(needed, chairs).rows));
    const patch = { ceremony_chairs_per_side: chairs, ceremony_rows: total, ceremony_reserved_rows: Math.min(kept, total) };
    setWedding({ ...wedding, ...patch });
    setFailed(false);
    try {
      await updateWedding(wedding.id, patch);
    } catch {
      setWedding(before);
      setFailed(true);
    }
  };

  const side = (row: number, offset: number) => (
    <div>
      {Array.from({ length: per }, (_, i) => {
        const chair = row * 2 * per + offset + i;
        return <i key={i} className={`ds-pew-seat${chair >= needed ? " is-spare" : row < reserved ? " is-reserved" : ""}`} />;
      })}
    </div>
  );

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <header className="ds-header" style={{ alignItems: "center" }}>
          <Link href="/guests/hosting" className="ds-back" aria-label={all.back}>
            <ChevronLeft stroke="currentColor" />
          </Link>
          <h1 className="ds-h1" style={{ flex: 1, fontSize: 27 }}>{t.title}</h1>
        </header>
        {failed && <div className="ds-note" role="alert">{t.failed}</div>}
        {!guests ? (
          <span className="ds-skeleton" style={{ height: 280, borderRadius: 22 }} aria-hidden />
        ) : needed === 0 ? (
          <p className="ds-quiet">{t.nobody}</p>
        ) : (
          <>
            <p style={{ margin: "0 2px 14px" }}>
              <strong className="ds-num" style={{ fontSize: 30, letterSpacing: "-0.02em" }}>{needed}</strong> <strong>{t.needed}</strong>
              <span className="ds-row-sub">{t.neededSub(coming, unsure)}</span>
            </p>
            <div className="ds-chips" role="group" aria-label={t.layouts}>
              {LAYOUTS.map((n) => (
                <button key={n} type="button" className="ds-chip ds-num" aria-pressed={n === per} onClick={() => save(n, reserved)}>
                  {t.layout(ceremonyRows(needed, n).rows, n)}
                </button>
              ))}
            </div>
            <div className="ds-pews" role="img" aria-label={t.drawing(rows, per)}>
              <div className="ds-row-sub" style={{ textAlign: "center", marginBottom: 12 }}>{t.front}</div>
              {Array.from({ length: rows }, (_, r) => (
                <div key={r} className="ds-pew ds-num">
                  <span>{r + 1}</span>
                  {side(r, 0)}
                  <span />
                  {side(r, per)}
                </div>
              ))}
            </div>
            <ul role="list" className="ds-legend" style={{ display: "flex", flexWrap: "wrap", gap: "0 18px", margin: "10px 0 0" }}>
              {reserved > 0 && <li><i className="ds-pew-seat is-reserved" style={{ width: 15, flex: "none" }} />{t.legendReserved}</li>}
              <li><i className="ds-pew-seat" style={{ width: 15, flex: "none" }} />{t.legendGuests}</li>
              {spare > 0 && <li><i className="ds-pew-seat is-spare" style={{ width: 15, flex: "none" }} />{t.legendSpare}</li>}
            </ul>
            <p className="ds-quiet" style={{ margin: "6px 2px 16px" }}>{t.installed(installed, spare)}</p>
            <ul role="list" className="ds-group">
              <SettingRow label={t.perSide} sub={t.perSideSub} value={per} min={1} max={20} onChange={(n) => save(n, reserved)} />
              <SettingRow label={t.reserved} sub={t.reservedSub(Math.min(reserved * 2 * per, needed))} value={reserved} min={0} max={Math.min(rows, 24)} onChange={(n) => save(per, n)} />
            </ul>
          </>
        )}
      </div>
    </main>
  );
}

function SettingRow({ label, sub, ...stepper }: { label: string; sub: string } & Omit<React.ComponentProps<typeof Stepper>, "label">) {
  return (
    <li className="ds-row">
      <span style={{ flex: 1 }}>
        <span className="ds-row-title">{label}</span>
        <span className="ds-row-sub">{sub}</span>
      </span>
      <Stepper label={label} {...stepper} />
    </li>
  );
}
