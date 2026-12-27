"use client";

import React, { useRef } from "react";
import { suggestNames } from "@union/shared";
import { useT } from "@/lib/i18n/client";

/** A name typed freely or picked among those in use. Once one is set, the
 *  others stay a tap away; the cross empties the field to type a new one. */
export function NameField({ id, label, hint, value, onChange, names }: {
  id: string; label: string; hint?: string; value: string; onChange: (value: string) => void; names: string[];
}) {
  const t = useT().tasks;
  const input = useRef<HTMLInputElement>(null);
  const { offered, current } = suggestNames(value, names);
  return (
    <div className="ds-form-field" style={{ minWidth: 0 }}>
      <label className="ds-label" htmlFor={id}>{label}</label>
      <div className="ds-clearable">
        <input ref={input} id={id} type="text" autoComplete="off" maxLength={60} value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
        {value && (
          <button
            type="button"
            aria-label={t.clear(label)}
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
          >
            <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>
      {hint && <p className="ds-hint" id={`${id}-hint`}>{hint}</p>}
      {offered.length > 0 && (
        <div className="ds-chips is-quiet" role="group" aria-label={t.choices(label)} style={{ margin: "8px 0 0", padding: "2px 0" }}>
          {offered.map((name) => (
            <button key={name} type="button" className="ds-chip" aria-pressed={name === current} onClick={() => onChange(name)}>{name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
