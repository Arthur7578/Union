"use client";

import React, { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";

/**
 * One-shot preview / edit dialog for an SMS invite, on the guest record
 * (design system v2). `initialMessage` is the template already resolved
 * with this guest's variables — the organiser may tweak it before sending;
 * edits are dispatch-only and never written back to the wedding-level
 * template.
 */
export function SmsInviteModal({
  initialMessage,
  recipient,
  sender,
  busy,
  error,
  onCancel,
  onSend,
}: {
  initialMessage: string;
  recipient: string;
  sender: string;
  busy: boolean;
  error?: string | null;
  onCancel: () => void;
  onSend: (message: string) => void;
}) {
  const s = useT().guests.record.sms;
  const [message, setMessage] = useState(initialMessage);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  const charCount = message.length;
  const gsm = /^[A-Za-z0-9 @£$¥èéùìòÇ\r\nØøÅå_ÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà]*$/.test(
    message,
  );
  const perSegment = gsm ? 160 : 70;
  const segments = Math.max(1, Math.ceil(charCount / perSegment));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sms-title"
      className="ds-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div>
        <h2 id="sms-title" className="ds-h2" style={{ margin: 0 }}>
          {s.title}
        </h2>
        <p className="ds-hint" style={{ marginTop: 6 }}>
          {s.lead}
        </p>

        <dl className="ds-answers" style={{ gridTemplateColumns: "auto 1fr", columnGap: 10, rowGap: 4, marginTop: 14 }}>
          <dt>{s.to}</dt>
          <dd style={{ margin: 0, fontWeight: 600 }}>{recipient || "—"}</dd>
          <dt>{s.from}</dt>
          <dd style={{ margin: 0, fontWeight: 600 }}>{sender || "—"}</dd>
        </dl>

        <div className="ds-form-field" style={{ marginTop: 14, marginBottom: 0 }}>
          <label htmlFor="sms-final" className="ds-label">
            {s.message}
          </label>
          <textarea
            id="sms-final"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={7}
            style={{ fontSize: 15, lineHeight: 1.45 }}
            disabled={busy}
          />
        </div>
        <div className="ds-hint" style={{ display: "flex", justifyContent: "space-between" }}>
          <span>{s.chars(charCount)}</span>
          <span>{s.segments(segments, gsm ? "GSM-7" : "Unicode")}</span>
        </div>

        {error && (
          <p role="alert" className="ds-error">
            {error}
          </p>
        )}

        <div className="ds-actions" style={{ marginTop: 18 }}>
          <button type="button" className="ds-btn is-ghost" onClick={onCancel} disabled={busy} style={{ flex: 1 }}>
            {s.cancel}
          </button>
          <button
            type="button"
            className="ds-btn"
            onClick={() => onSend(message)}
            disabled={busy || message.trim().length === 0}
            style={{ flex: 1 }}
          >
            {busy ? s.sending : s.send}
          </button>
        </div>
      </div>
    </div>
  );
}
