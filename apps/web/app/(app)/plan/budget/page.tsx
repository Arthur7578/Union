"use client";

import React from "react";
import Link from "next/link";
import { T } from "@/lib/theme";
import { BudgetSections } from "@/components/SectionTabs";
import { DemoBanner } from "@/components/SampleBadge";
import { PageHeader, SectionLabel, ProgressBar, UnionNote, Card, StatusPill } from "@/components/ui";
import { ChevronRight } from "@/components/icons";
import { money } from "@/lib/format";
import { getSample, type BudgetLine } from "@/lib/sample";
import { useLocale } from "@/lib/i18n/client";
import { budgetTotals, committedPct, type BudgetLineStatus } from "@union/shared";

const PILL: Record<BudgetLineStatus, "green" | "amber" | "sand"> = {
  booked: "green",
  in_motion: "amber",
  todo: "sand",
};
const BAR: Record<BudgetLineStatus, string> = {
  booked: T.green,
  in_motion: T.accent,
  todo: T.taupe,
};

export default function BudgetPage() {
  const { t, locale } = useLocale();
  const sample = getSample(t);
  // Totals come from the lines, so the headline always matches the list.
  const totals = budgetTotals(sample.budget);
  const vendorName = new Map(sample.vendors.map((v) => [v.id, v.name]));

  return (
    <main className="u-main">
      <BudgetSections />
      <DemoBanner />
      <PageHeader kicker={t.plan.budgetSubtitle} title={t.plan.budgetTitle} />
      <div style={{ height: 16 }} />

      <div style={{ padding: "0 2px" }}>
        <div className="u-kicker">
          {t.plan.committedOf(money(totals.planned, locale))}
        </div>
        <div
          className="u-serif"
          style={{
            fontWeight: 600,
            fontSize: 52,
            lineHeight: 1,
            color: T.ink,
            marginTop: 7,
          }}
        >
          {money(totals.committed, locale)}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        <ProgressBar pct={totals.pct} height={12} />
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          marginTop: 12,
          padding: "0 2px",
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: "50%",
            background: totals.room >= 0 ? T.green : T.rose,
          }}
        />
        {totals.room >= 0 ? (
          <span style={{ fontWeight: 500, fontSize: 13.5, color: T.ink2 }}>
            <b style={{ color: T.greenInk }}>
              {t.plan.underCeiling.strong(money(totals.room, locale))}
            </b>
            {t.plan.underCeiling.trail}
          </span>
        ) : (
          <span style={{ fontWeight: 600, fontSize: 13.5, color: T.rose }}>
            {t.plan.overCeiling(money(-totals.room, locale))}
          </span>
        )}
      </div>

      <div style={{ marginTop: 18 }}>
        <UnionNote>
          {t.plan.unionSavings.before}{" "}
          <b style={{ color: T.ink }}>{t.plan.unionSavings.strong}</b>
          {t.plan.unionSavings.after}
        </UnionNote>
      </div>

      <SectionLabel>{t.plan.byLine}</SectionLabel>
      <ul
        aria-label={t.plan.byLine}
        style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}
      >
        {sample.budget.map((line) => (
          <li key={line.key}>
            {line.vendorId ? (
              // A line with a vendor opens that vendor (the deal, approve).
              <Link href={`/vendors/${line.vendorId}`} style={{ display: "block" }}>
                <LineCard line={line} vendor={vendorName.get(line.vendorId)} linked />
              </Link>
            ) : (
              <LineCard line={line} />
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}

function LineCard({
  line,
  vendor,
  linked = false,
}: {
  line: BudgetLine;
  vendor?: string;
  linked?: boolean;
}) {
  const { t, locale } = useLocale();
  return (
    <Card onClick={linked ? () => {} : undefined} style={{ padding: "13px 15px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 15, color: T.ink }}>{line.label}</div>
          <div
            style={{
              fontSize: 12.5,
              color: T.faint,
              marginTop: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {vendor ?? t.plan.lineNoVendor}
            {line.quote ? ` · ${t.plan.lineQuote(money(line.quote, locale))}` : ""}
          </div>
        </div>
        <StatusPill tone={PILL[line.status]}>{t.plan.lineStatus[line.status]}</StatusPill>
        {linked && <ChevronRight />}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
        <div style={{ flex: 1 }}>
          <ProgressBar pct={committedPct(line)} color={BAR[line.status]} height={6} track={T.line} />
        </div>
        <span style={{ fontSize: 12.5, color: T.faint, flexShrink: 0 }}>
          {t.plan.lineAmounts(money(line.committed, locale), money(line.planned, locale))}
        </span>
      </div>
    </Card>
  );
}
