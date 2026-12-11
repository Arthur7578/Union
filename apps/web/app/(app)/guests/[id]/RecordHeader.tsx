"use client";

import React, { useState } from "react";
import Link from "next/link";
import { guestReplyStatus } from "@union/shared";
import { updateGuest, type GuestWithRsvp } from "@/lib/data";
import { useT } from "@/lib/i18n/client";
import { parseAge } from "@/lib/guestRecord";
import { ChevronLeft } from "@/components/icons";

type Reply = "attending" | "maybe" | "declined" | "pending";

/**
 * The top of a guest's record: back to the list, their name, where their
 * reply stands, and their age, edited in place (it only matters for the meal
 * or a bed, so it stays out of the way).
 */
export function RecordHeader({
  guest,
  onSaved,
}: {
  guest: GuestWithRsvp;
  onSaved: (patch: Partial<GuestWithRsvp>) => void;
}) {
  const t = useT();
  const r = t.guests.record;
  const status = guestReplyStatus(guest) as Reply;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const age = parseAge(draft);
      const updated = await updateGuest(guest.id, { age_years: age });
      onSaved(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : r.age.saveError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start", marginBottom: 8 }}>
        <Link href="/guests" className="ds-back" aria-label={r.back}>
          <ChevronLeft stroke="currentColor" />
        </Link>
        <h1 className="ds-h1" style={{ fontSize: 30, flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
          {`${guest.first_name} ${guest.last_name ?? ""}`.trim()}
        </h1>
      </header>
      <div className="ds-actions" style={{ margin: "0 2px 6px", fontSize: 14 }}>
        <span className={`ds-status is-${status}`}>{r.status[status]}</span>
        <span aria-hidden className="ds-quiet">
          ·
        </span>
        {editing ? (
          <>
            <label htmlFor="age-inline" className="ds-quiet" style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>
              {r.age.label}
            </label>
            <input
              id="age-inline"
              type="number"
              min={0}
              max={130}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(null);
              }}
              onBlur={() => void save()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void save();
                } else if (e.key === "Escape") {
                  setEditing(false);
                  setError(null);
                }
              }}
              disabled={busy}
              autoFocus
              style={{ width: 88, minHeight: 40, padding: "6px 12px" }}
            />
            {error && <span className="ds-error" style={{ margin: 0 }}>{error}</span>}
          </>
        ) : guest.age_years != null ? (
          <>
            <span className="ds-quiet">{r.age.yearsOld(guest.age_years)}</span>
            <button
              type="button"
              className="ds-link"
              onClick={() => {
                setDraft(String(guest.age_years ?? ""));
                setEditing(true);
              }}
            >
              {r.age.edit}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="ds-link"
            onClick={() => {
              setDraft("");
              setEditing(true);
            }}
          >
            {r.age.add}
          </button>
        )}
      </div>
    </>
  );
}
