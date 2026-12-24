"use client";

import React from "react";
import { useT } from "@/lib/i18n/client";

const Sign = ({ d }: { d: string }) => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <path d={d} />
  </svg>
);

/** A number changed one by one (design system v2). */
export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const t = useT().seating;
  return (
    <div className="ds-stepper" role="group" aria-label={label}>
      <button type="button" className="ds-back" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${t.form.less}: ${label}`}>
        <Sign d="M5 12h14" />
      </button>
      <output className="ds-num">{value}</output>
      <button type="button" className="ds-back" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${t.form.more}: ${label}`}>
        <Sign d="M12 5v14M5 12h14" />
      </button>
    </div>
  );
}
