"use client";

import React, { useState } from "react";
import Link from "next/link";
import { guestLinkPath, guestLinkUrl, type Wedding } from "@union/shared";
import { fetchGuest, type GuestWithRsvp } from "@/lib/data";
import { DEFAULT_SMS_TEMPLATE, resolveSmsTemplate, smsBlockers } from "@/lib/sms";
import { getDictionary } from "@/lib/i18n";
import { guestLanguage } from "@/lib/guestRecord";
import { useLocale } from "@/lib/i18n/client";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import { SmsInviteModal } from "@/components/SmsInviteModal";

/**
 * How the invitation reaches this guest: their personal link, copied, by
 * email (written in their language) or by SMS through the wedding's sender.
 */
export function InviteSection({
  guest,
  wedding,
  onGuestChanged,
}: {
  guest: GuestWithRsvp;
  wedding: Wedding;
  onGuestChanged: (g: GuestWithRsvp) => void;
}) {
  const { t, locale } = useLocale();
  const r = t.guests.record;
  const [copied, setCopied] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsBusy, setSmsBusy] = useState(false);
  // Shown inside the dialog: it covers the page, so a message behind it
  // would go unseen.
  const [smsError, setSmsError] = useState<string | null>(null);
  const [smsSent, setSmsSent] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const url = guestLinkUrl(origin, guest.invite_token);
  // Decided from the number /api/send-sms actually sends to (`phone_e164`) and
  // by its rules, so the button is only live when the route would accept it.
  const blockers = smsBlockers({
    phone: guest.phone,
    phoneE164: guest.phone_e164,
    sender: wedding.sms_sender,
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  };

  // A mailto link, written in the guest's own language.
  const inviteMail = (() => {
    if (!guest.email) return null;
    const inv = getDictionary(guestLanguage(guest, wedding, locale)).guests.record.invite;
    const couple = [wedding.partner_one, wedding.partner_two].filter(Boolean).join(" & ") || inv.us;
    return `mailto:${encodeURIComponent(guest.email)}?subject=${encodeURIComponent(
      inv.emailSubject(couple),
    )}&body=${encodeURIComponent(inv.emailBody(guest.first_name, url, couple))}`;
  })();

  const smsPreview = () =>
    resolveSmsTemplate(wedding.sms_template || DEFAULT_SMS_TEMPLATE, {
      guest_first_name: guest.first_name ?? "",
      guest_access_link: url,
      partner_1_first_name: wedding.partner_one ?? "",
      partner_2_first_name: wedding.partner_two ?? "",
    });

  const sendSms = async (message: string) => {
    setSmsBusy(true);
    setSmsError(null);
    try {
      const {
        data: { session },
      } = await getBrowserSupabase().auth.getSession();
      if (!session?.access_token) throw new Error(r.invite.signedOut);
      const res = await fetch("/api/send-sms", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ weddingId: wedding.id, guestId: guest.id, message }),
      });
      const payload = await res.json().catch(() => ({}));
      // The server names what's missing (which Brevo setting, say): show it.
      if (!res.ok) throw new Error(typeof payload.error === "string" ? payload.error : r.invite.smsError);
      setSmsOpen(false);
      setSmsSent(r.invite.smsSent(payload.recipient));
      const fresh = await fetchGuest(guest.id);
      if (fresh) onGuestChanged(fresh);
    } catch (e) {
      setSmsError(e instanceof Error ? e.message : r.invite.smsError);
    } finally {
      setSmsBusy(false);
    }
  };

  return (
    <section aria-labelledby="rec-invite">
      <h2 id="rec-invite" className="ds-h2">
        {r.invite.title}
      </h2>
      <div className="ds-card">
        <p className="ds-quiet" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 14 }}>
          {guestLinkPath(guest.invite_token)}
        </p>
        <div className="ds-actions">
          <button type="button" className="ds-btn is-small" onClick={copyLink}>
            {copied ? r.invite.copied : r.invite.copy}
          </button>
          {inviteMail && (
            <a href={inviteMail} className="ds-btn is-ghost is-small">
              {r.invite.email}
            </a>
          )}
          <button
            type="button"
            className="ds-btn is-ghost is-small"
            onClick={() => {
              setSmsError(null);
              setSmsOpen(true);
            }}
            disabled={blockers.length > 0}
          >
            {r.invite.sms}
          </button>
        </div>
        {blockers.length > 0 && (
          <div className="ds-hint" style={{ marginTop: 12, display: "grid", gap: 4 }}>
            {blockers.includes("no-phone") && <span>{r.invite.noPhone}</span>}
            {blockers.includes("no-country") && <span>{r.invite.noCountry}</span>}
            {blockers.includes("invalid-phone") && <span>{r.invite.invalidPhone}</span>}
            {blockers.includes("no-sender") && (
              <span>
                {r.invite.noSender}{" "}
                <Link href="/guests/sms-template" className="ds-link" style={{ fontSize: 13 }}>
                  {r.invite.openSms}
                </Link>
              </span>
            )}
          </div>
        )}
        {smsSent && (
          <p role="status" className="ds-ok">
            {smsSent}
          </p>
        )}
      </div>
      {guest.rsvp_reminder_sent_at && (
        <p className="ds-hint">
          {r.invite.lastReminder(new Date(guest.rsvp_reminder_sent_at).toLocaleDateString(locale))}
        </p>
      )}
      {smsOpen && (
        <SmsInviteModal
          initialMessage={smsPreview()}
          recipient={guest.phone_e164 ?? ""}
          sender={wedding.sms_sender ?? ""}
          busy={smsBusy}
          error={smsError}
          onCancel={() => {
            setSmsError(null);
            setSmsOpen(false);
          }}
          onSend={sendSms}
        />
      )}
    </section>
  );
}
