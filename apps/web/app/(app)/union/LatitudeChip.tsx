"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { T, alpha } from "@/lib/theme";
import { Spark } from "@/components/icons";
import { useT } from "@/lib/i18n/client";
import { AUTONOMY_LEVELS, requestLatitude, type Autonomy } from "@union/shared";

/**
 * How much Union may do on its own for one request, set at the moment of
 * delegating (docs/product/organiser-ia.md, "Per-request latitude"). Shows
 * the level this request runs with, says "for this request", and names the
 * default next to it, so an override is never mistaken for the default.
 * The override lives with the request; the default stays in You › Union.
 */
export function LatitudeChip({
  weddingDefault,
  value,
  onChange,
}: {
  weddingDefault: unknown;
  value: Autonomy | null;
  onChange: (level: Autonomy | null) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const groupId = useId();
  const { level, defaultLevel, overridden } = requestLatitude(weddingDefault, value);
  const label: Record<Autonomy, string> = {
    ask: t.plan.autonomyAsk,
    suggest: t.plan.autonomySuggest,
    auto: t.plan.autonomyAuto,
  };

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={groupId}
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 9,
          width: "100%",
          textAlign: "left",
          cursor: "pointer",
          background: overridden ? T.accentSoft : T.surface,
          border: `1px solid ${overridden ? T.accentBorder : T.line}`,
          borderRadius: 16,
          padding: "11px 13px",
          minHeight: 44,
          color: T.ink,
        }}
      >
        <Spark size={14} color={T.accent} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 500, lineHeight: 1.4 }}>
          {t.union.latitudeShort[level]}
        </span>
        <span
          style={{
            flexShrink: 0,
            fontSize: 11,
            fontWeight: 600,
            color: T.accentInk,
            background: alpha(T.white, 0.7),
            borderRadius: 20,
            padding: "3px 8px",
          }}
        >
          {t.union.forThisRequest}
        </span>
      </button>
      <div style={{ fontSize: 12, color: T.faint, marginTop: 7, padding: "0 4px" }}>
        {t.union.latitudeDefault(label[defaultLevel])} ·{" "}
        <Link href="/account/union" className="u-link" style={{ fontSize: 12 }}>
          {t.union.changeDefault}
        </Link>
      </div>

      {open && (
        <div
          id={groupId}
          role="radiogroup"
          aria-label={t.union.latitudeGroup}
          style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}
        >
          {AUTONOMY_LEVELS.map((key) => {
            const on = key === level;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  onChange(key === defaultLevel ? null : key);
                  setOpen(false);
                }}
                style={{
                  textAlign: "left",
                  cursor: "pointer",
                  background: on ? T.white : "transparent",
                  border: `1px solid ${on ? T.accentBorder : T.line}`,
                  borderRadius: 14,
                  padding: "10px 12px",
                  minHeight: 44,
                  color: T.ink,
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                  {label[key]}
                  {key === defaultLevel && (
                    <span style={{ fontWeight: 400, color: T.faint }}> · {t.union.yourDefault}</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: T.muted, marginTop: 2, lineHeight: 1.45 }}>
                  {t.union.latitudeShort[key]}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
