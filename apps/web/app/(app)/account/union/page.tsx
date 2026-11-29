"use client";

import React, { useState } from "react";
import Link from "next/link";
import { T, alpha } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import { useWedding } from "@/lib/wedding";
import { updateWedding } from "@/lib/data";
import { BackHeader } from "@/components/BackHeader";
import { SampleBadge } from "@/components/SampleBadge";
import { SectionLabel } from "@/components/ui";
import { ChevronRight, Spark } from "@/components/icons";
import type { Autonomy } from "@union/shared";

/**
 * How Union behaves in general, in one place: how much it does on its own,
 * the accounts it acts through, and what it tells you. The Union tab is only
 * for handing it work (docs/product/organiser-ia.md).
 */
export default function UnionSettingsPage() {
  const t = useT();
  const { wedding, setWedding } = useWedding();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!wedding) return null;

  const AUTONOMY: { key: Autonomy; label: string; desc: string }[] = [
    { key: "ask", label: t.plan.autonomyAsk, desc: t.plan.autonomyDescAsk },
    { key: "suggest", label: t.plan.autonomySuggest, desc: t.plan.autonomyDescSuggest },
    { key: "auto", label: t.plan.autonomyAuto, desc: t.plan.autonomyDescAuto },
  ];
  const autonomy = (wedding.autonomy as Autonomy) || "ask";
  const current = AUTONOMY.find((a) => a.key === autonomy) ?? AUTONOMY[0];

  const CONNECTED: { key: string; label: string; status: string; on: boolean }[] = [
    { key: "calendar", label: t.account.connectedCalendar, status: t.account.connectedCalendarStatus, on: true },
    { key: "email", label: t.account.connectedEmail, status: t.account.connectedOn, on: true },
    { key: "contacts", label: t.account.connectedContacts, status: t.account.connectedOff, on: false },
  ];

  const setAutonomy = async (value: Autonomy) => {
    if (value === autonomy || busy) return;
    setBusy(true);
    setError(null);
    try {
      setWedding(await updateWedding(wedding.id, { autonomy: value }));
    } catch {
      // Without this the toggle just silently refuses to move.
      setError(t.plan.autonomyError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="u-main">
      <BackHeader title={t.account.unionTitle} subtitle={t.account.kicker} fallback="/account" />

      <SectionLabel style={{ marginTop: 0 }}>{t.plan.autonomyLabel}</SectionLabel>
      <div style={{ borderRadius: 22, background: T.surface, border: `1px solid ${T.line}`, padding: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              background: T.accentSoft,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Spark size={15} color={T.accent} />
          </span>
          <div style={{ fontSize: 13, color: T.muted, lineHeight: 1.5 }}>
            {t.account.unionAutonomyIntro}
          </div>
        </div>
        <div
          role="tablist"
          aria-label={t.plan.autonomyLabel}
          style={{
            display: "flex",
            gap: 5,
            background: T.bgTop,
            borderRadius: 14,
            padding: 4,
            marginTop: 14,
            opacity: busy ? 0.6 : 1,
          }}
        >
          {AUTONOMY.map((a) => {
            const on = a.key === autonomy;
            return (
              <button
                key={a.key}
                type="button"
                role="tab"
                aria-selected={on}
                disabled={busy}
                onClick={() => setAutonomy(a.key)}
                style={{
                  flex: 1,
                  textAlign: "center",
                  cursor: "pointer",
                  background: on ? T.white : "transparent",
                  borderRadius: 11,
                  border: "none",
                  padding: "9px 4px",
                  fontWeight: 600,
                  fontSize: 13,
                  color: on ? T.ink : T.faint,
                  boxShadow: on ? `0 2px 6px ${alpha(T.ink, 0.06)}` : "none",
                }}
              >
                {a.label}
              </button>
            );
          })}
        </div>
        <div style={{ fontSize: 13, color: T.muted, marginTop: 12, lineHeight: 1.5 }}>
          {current.desc}
        </div>
        {error && (
          <div role="alert" style={{ fontSize: 12.5, color: T.accentInk, marginTop: 8 }}>
            {error}
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          padding: "0 4px 11px",
          marginTop: 24,
        }}
      >
        <div className="u-section-label">{t.account.unionAccountsSection}</div>
        <SampleBadge />
      </div>
      <div style={{ borderRadius: 18, background: T.surface, border: `1px solid ${T.line}`, overflow: "hidden" }}>
        {CONNECTED.map((c, i) => (
          <div
            key={c.key}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 15px",
              borderBottom: i < CONNECTED.length - 1 ? `1px solid ${T.line}` : "none",
            }}
          >
            <span style={{ fontWeight: 600, fontSize: 14.5, color: T.ink, flex: 1 }}>{c.label}</span>
            <span style={{ fontWeight: 600, fontSize: 12.5, color: c.on ? T.greenInk : T.label }}>
              {c.status}
            </span>
          </div>
        ))}
      </div>

      <Link
        href="/account/union/notifications"
        style={{
          marginTop: 14,
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "14px 15px",
          borderRadius: 18,
          background: T.surface,
          border: `1px solid ${T.line}`,
          textDecoration: "none",
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14.5, color: T.ink }}>{t.account.notificationsRow}</div>
          <div style={{ fontSize: 12, color: T.faint, marginTop: 1 }}>{t.account.notificationsSub}</div>
        </div>
        <ChevronRight size={16} stroke={T.taupe} />
      </Link>
    </main>
  );
}
