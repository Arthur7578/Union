"use client";

import React, { useState } from "react";
import type { Guest } from "@union/shared";
import { resetGuestAccess } from "@/lib/data";
import { guestEmailStatus } from "@/lib/guestEmailStatus";
import { useT } from "@/lib/i18n/client";

/**
 * Under a guest's email on their page: whether the couple can rely on it,
 * whether the guest's invitation is secured, and a way to undo it when the
 * wrong person secured it from the group link. Design system v2 (the guest
 * record is its only page).
 */
export function GuestEmailStatus({
  guest,
  onReset,
}: {
  guest: Pick<
    Guest,
    "id" | "first_name" | "email" | "email_source" | "email_confirmed_at" | "profile_id"
  >;
  /** Called after a reset so the page can reload the guest. */
  onReset: () => Promise<void> | void;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const status = guestEmailStatus(guest);
  const secured = Boolean(guest.profile_id);
  const canReset = secured || guest.email_source === "guest";

  const label =
    status === "confirmed"
      ? t.guestEmailStatus.confirmed
      : status === "organiserUnconfirmed"
        ? t.guestEmailStatus.organiserUnconfirmed
        : status === "guestUnconfirmed"
          ? t.guestEmailStatus.guestUnconfirmed
          : t.guestEmailStatus.none;

  const reset = async () => {
    if (!confirm(t.guestEmailStatus.resetConfirm(guest.first_name))) return;
    setBusy(true);
    setNote(null);
    try {
      await resetGuestAccess(guest.id);
      await onReset();
      setNote({
        tone: "ok",
        text: `${t.guestEmailStatus.resetDone} ${t.guestEmailStatus.resetLimit}`,
      });
    } catch {
      setNote({ tone: "error", text: t.guestEmailStatus.resetError });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ds-hint">
      <div
        className={`ds-status ${status === "confirmed" ? "is-attending" : status === "none" ? "is-declined" : "is-pending"}`}
      >
        {label}
      </div>
      {secured && <div style={{ marginTop: 4 }}>{t.guestEmailStatus.secured}</div>}
      {canReset && (
        <button
          type="button"
          className="ds-link"
          onClick={() => void reset()}
          disabled={busy}
          style={{ marginTop: 6, fontSize: 13, textDecoration: "underline", cursor: busy ? "wait" : "pointer" }}
        >
          {t.guestEmailStatus.resetButton}
        </button>
      )}
      {note && (
        <p role="status" className={note.tone === "ok" ? "ds-ok" : "ds-error"} style={{ marginLeft: 0 }}>
          {note.text}
        </p>
      )}
    </div>
  );
}
