"use client";

import React from "react";
import Link from "next/link";
import { T, alpha } from "@/lib/theme";
import { useWedding } from "@/lib/wedding";
import { useProfile } from "@/lib/profile";
import { guestStats } from "@/lib/data";
import { useGuestAttention, useGuests, useRsvpNudge } from "../guests/useGuests";
import { GuestTasks } from "./GuestTasks";
import {
  daysUntil,
  firstName,
  formatLongDate,
  initial,
  todayKicker,
} from "@/lib/format";
import { Card, SectionLabel, Button } from "@/components/ui";
import { SampleBadge } from "@/components/SampleBadge";
import { Check } from "@/components/icons";
import { getSample } from "@/lib/sample";
import { useLocale } from "@/lib/i18n/client";

export default function TodayPage() {
  const { wedding } = useWedding();
  const { profile } = useProfile();
  const { locale, t } = useLocale();
  const { guests, reload } = useGuests(wedding?.id);
  const nudge = useRsvpNudge(wedding, guests, reload, t);
  const attention = useGuestAttention(wedding?.id, guests);

  if (!wedding) return null;
  const stats = guests ? guestStats(guests) : null;
  const handling = getSample(t).handling;
  const days = daysUntil(wedding.event_date);
  const name = firstName(wedding.partner_one, locale);
  const venueLine = [wedding.venue_name, formatLongDate(wedding.event_date, locale)]
    .filter(Boolean)
    .join(" · ");

  return (
    <main className="u-main">
      {/* Greeting */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, padding: "0 2px" }}>
        <div>
          <div className="u-kicker">{todayKicker(locale)}</div>
          <h1
            className="u-serif"
            style={{
              fontWeight: 600,
              fontSize: 40,
              lineHeight: 1.02,
              color: T.ink,
              margin: "9px 0 0",
            }}
          >
            {t.today.goodMorning(name)}
          </h1>
        </div>
        <Link
          href="/account"
          title={t.account.title}
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: T.accentPink,
            border: `1.5px solid ${alpha(T.white, 0.9)}`,
            boxShadow: `0 3px 10px ${T.line3}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            textDecoration: "none",
            marginTop: 2,
          }}
        >
          <span
            className="u-serif"
            style={{ fontWeight: 600, fontSize: 19, color: T.accentInk }}
          >
            {initial(profile?.full_name || wedding.partner_one)}
          </span>
        </Link>
      </div>

      {/* Countdown */}
      <div
        style={{
          marginTop: 20,
          borderRadius: 26,
          background: T.heroGradient,
          padding: "22px 22px 20px",
          boxShadow: `inset 0 1px 0 ${alpha(T.white, 0.7)}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{ width: 7, height: 7, borderRadius: "50%", background: T.green }}
          />
          <span
            style={{
              fontWeight: 600,
              fontSize: 11,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: T.greenInk,
            }}
          >
            {t.today.onTrack}
          </span>
        </div>
        <div
          className="u-serif"
          style={{
            fontWeight: 600,
            fontSize: 56,
            lineHeight: 1,
            color: T.ink,
            marginTop: 14,
          }}
        >
          {days !== null && days >= 0 ? days : "—"}{" "}
          <span style={{ fontSize: 22, color: T.faint, fontWeight: 500 }}>
            {days !== null && days >= 0 ? t.today.daysToGo : t.today.setYourDate}
          </span>
        </div>
        {venueLine && (
          <div style={{ fontSize: 14, color: T.muted, marginTop: 9 }}>
            {venueLine}
          </div>
        )}
        <div style={{ height: 1, background: T.line2, margin: "16px 0 14px" }} />
        <div style={{ fontSize: 14, lineHeight: 1.55, color: T.ink2 }}>
          {t.today.handlingLead.before}{" "}
          <b style={{ color: T.ink }}>{t.today.handlingLead.strong}</b>{" "}
          {t.today.handlingLead.after}
        </div>
      </div>

      {/* Needs you today: the real guest items first (one to-do list for
          the app, docs/product/organiser-ia.md), then the sample vendor task. */}
      <SectionLabel>{t.today.needsYou}</SectionLabel>
      {attention.items && stats && (
        <GuestTasks
          items={attention.items}
          nudge={nudge}
          headcount={{ firm: stats.headcount, ceiling: stats.headcountMax }}
          t={t}
        />
      )}
      <Card style={{ padding: 18, boxShadow: `0 10px 26px ${alpha(T.ink, 0.06)}` }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
          <SampleBadge />
        </div>
        <div
          className="u-serif"
          style={{ fontWeight: 600, fontSize: 23, lineHeight: 1.15, color: T.ink }}
        >
          {t.today.approveFlorist}
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: T.muted, marginTop: 8 }}>
          {t.today.floristBody.before}{" "}
          <b style={{ color: T.ink }}>{t.today.floristBody.priceHighlight}</b>
          {t.today.floristBody.middle}
          <span style={{ color: T.greenInk, fontWeight: 600 }}>
            {t.today.floristBody.savings}
          </span>
          {t.today.floristBody.end}
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <Link href="/vendors/the-wild-stem" style={{ flex: 1.4 }}>
            <Button style={{ width: "100%" }}>{t.today.approve}</Button>
          </Link>
          <Link href="/vendors/the-wild-stem" style={{ flex: 1 }}>
            <Button variant="secondary" style={{ width: "100%" }}>
              {t.today.review}
            </Button>
          </Link>
        </div>
      </Card>

      {/* Live guest snapshot (real data) */}
      <SectionLabel>{t.today.yourGuests}</SectionLabel>
      <Link href="/guests">
        <Card onClick={() => {}} style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ display: "flex", textAlign: "center" }}>
            <SnapStat
              value={stats ? stats.coming : "—"}
              label={t.today.guestStatsComing}
              color={T.greenDeep}
            />
            {/* A fourth column only when there's something in it — the snapshot
                stays a three-up row for couples not using the option. */}
            {stats && stats.maybe > 0 && (
              <>
                <Divider />
                <SnapStat
                  value={stats.maybe}
                  label={t.today.guestStatsMaybe}
                  color={T.blueInk}
                />
              </>
            )}
            <Divider />
            <SnapStat
              value={stats ? stats.waiting : "—"}
              label={t.today.guestStatsWaiting}
              color={T.amberInk}
            />
            <Divider />
            <SnapStat
              value={stats ? stats.declined : "—"}
              label={t.today.guestStatsCant}
              color={T.rose}
            />
          </div>
          <div
            style={{
              borderTop: `1px solid ${T.line}`,
              padding: "12px 16px",
              fontSize: 13,
              color: T.muted,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>
              {stats
                ? stats.maybe > 0
                  ? t.today.guestStatsSummaryRange(
                      stats.parties,
                      stats.headcount,
                      stats.headcountMax,
                    )
                  : t.today.guestStatsSummary(stats.parties, stats.invited)
                : t.common.loading}
            </span>
            <span style={{ color: T.accentInk, fontWeight: 600 }}>
              {t.today.openGuests}
            </span>
          </div>
        </Card>
      </Link>

      {/* Union is handling (sample) */}
      <SectionLabel style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>{t.today.unionHandling}</span>
        <SampleBadge />
      </SectionLabel>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {handling.map((item, i) => (
          <div
            key={item.title}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 13,
              padding: "15px 16px",
              borderBottom:
                i < handling.length - 1 ? `1px solid ${T.line}` : "none",
            }}
          >
            <PulseDot delay={i * 0.6} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 500, fontSize: 14.5, color: T.ink }}>
                {item.title}
              </div>
              <div style={{ fontWeight: 400, fontSize: 12.5, color: T.faint, marginTop: 2 }}>
                {item.sub}
              </div>
            </div>
            <span style={{ fontWeight: 600, fontSize: 11, color: T.amberInk }}>
              {item.tag}
            </span>
          </div>
        ))}
      </Card>

      {/* Just closed (sample) */}
      <SectionLabel style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>{t.today.justClosed}</span>
        <SampleBadge />
      </SectionLabel>
      <Card style={{ display: "flex", alignItems: "center", gap: 13 }}>
        <span
          style={{
            width: 26,
            height: 26,
            borderRadius: "50%",
            background: T.greenBg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Check />
        </span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: 14.5, color: T.ink }}>
            {t.today.venueDepositPaid}
          </div>
          <div style={{ fontSize: 12.5, color: T.faint, marginTop: 2 }}>
            {t.today.venueDepositMeta(wedding.venue_name ?? "Wildflower Barn", name)}
          </div>
        </div>
      </Card>
    </main>
  );
}

function SnapStat({
  value,
  label,
  color,
}: {
  value: React.ReactNode;
  label: string;
  color: string;
}) {
  return (
    <div style={{ flex: 1, padding: "16px 8px" }}>
      <div className="u-serif" style={{ fontWeight: 600, fontSize: 30, color, lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontWeight: 600, fontSize: 11, color: T.faint, marginTop: 5 }}>
        {label}
      </div>
    </div>
  );
}

function Divider() {
  return <div style={{ width: 1, background: T.line, margin: "12px 0" }} />;
}

function PulseDot({ delay }: { delay: number }) {
  return (
    <span style={{ position: "relative", width: 9, height: 9, flexShrink: 0 }}>
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: T.amber,
          animation: `unionpulse 2.4s ease-in-out infinite ${delay}s`,
        }}
      />
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: T.amber,
        }}
      />
    </span>
  );
}
