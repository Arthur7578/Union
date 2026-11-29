"use client";

import React from "react";
import { T, alpha } from "@/lib/theme";
import { PlanSections } from "@/components/SectionTabs";
import { DemoBanner } from "@/components/SampleBadge";
import { PageHeader, UnionNote } from "@/components/ui";
import { getSample } from "@/lib/sample";
import { useT } from "@/lib/i18n/client";

export default function WeekendPage() {
  const t = useT();
  const sample = getSample(t);
  const DAYS = [
    { code: t.plan.days.fri.code, label: t.plan.days.fri.label, active: false },
    { code: t.plan.days.sat.code, label: t.plan.days.sat.label, active: true },
    { code: t.plan.days.sun.code, label: t.plan.days.sun.label, active: false },
  ];

  return (
    <main className="u-main wide">
      <PlanSections />
      <DemoBanner />
      <PageHeader kicker={t.plan.weekendSubtitle} title={t.plan.weekendTitle} />
      <div style={{ height: 16 }} />

      {/* Day selector */}
      <div style={{ display: "flex", gap: 8 }}>
        {DAYS.map((d) => (
          <div
            key={d.code}
            style={{
              flex: 1,
              textAlign: "center",
              background: d.active ? T.accentSoft : T.white,
              border: `1px solid ${d.active ? T.accentBorder : alpha(T.ink, 0.1)}`,
              borderRadius: 14,
              padding: "9px 0",
            }}
          >
            <div
              style={{
                fontWeight: 700,
                fontSize: 11,
                color: d.active ? T.ink : T.muted2,
              }}
            >
              {d.code}
            </div>
            <div
              style={{
                fontWeight: 600,
                fontSize: 12,
                color: d.active ? T.accentInk : T.faint,
                marginTop: 2,
              }}
            >
              {d.label}
            </div>
          </div>
        ))}
      </div>

      {/* Timeline */}
      <div style={{ position: "relative", paddingLeft: 74, marginTop: 24 }}>
        <div
          style={{
            position: "absolute",
            left: 62,
            top: 8,
            bottom: 14,
            width: 2,
            background: alpha(T.ink, 0.08),
          }}
        />
        {sample.schedule.map((m, i) => (
          <div key={i} style={{ position: "relative", paddingBottom: 22 }}>
            <span
              style={{
                position: "absolute",
                left: m.accent ? -17 : -16,
                top: m.accent ? 3 : 4,
                width: m.accent ? 12 : 10,
                height: m.accent ? 12 : 10,
                borderRadius: "50%",
                background: m.accent ? T.accent : T.sandBg,
                border: m.accent ? `2px solid ${T.white}` : `2px solid ${T.sand}`,
                boxShadow: m.accent ? `0 0 0 2px ${T.accentBorder}` : "none",
              }}
            />
            <span
              className={m.accent ? "u-serif" : undefined}
              style={{
                position: "absolute",
                left: -74,
                top: 2,
                width: 52,
                textAlign: "right",
                fontWeight: m.accent ? 700 : 600,
                fontSize: m.accent ? 16 : 13,
                color: m.accent ? T.accentInk : T.faint,
              }}
            >
              {m.time}
            </span>
            <div
              className={m.accent ? "u-serif" : undefined}
              style={{
                fontWeight: 600,
                fontSize: m.accent ? 19 : 15,
                color: T.ink,
              }}
            >
              {m.title}
            </div>
            <div style={{ fontSize: 12.5, color: T.faint, marginTop: 2 }}>
              {m.sub}
            </div>
            <div style={{ marginTop: 7 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontWeight: 600,
                  fontSize: 11,
                  color: T.mauve,
                  background: T.roseBg,
                  borderRadius: 7,
                  padding: "3px 8px",
                }}
              >
                {m.loc}
              </span>
            </div>
          </div>
        ))}
      </div>

      <UnionNote>{t.plan.weekendNote}</UnionNote>
    </main>
  );
}
