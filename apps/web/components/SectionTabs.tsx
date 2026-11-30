"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { T, alpha } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

export type Section = { href: string; label: string };

/** Plan's sections, shared with the design-system-v2 tabs (DsSectionTabs). */
export function planSections(t: Dictionary): Section[] {
  return [
    { href: "/today", label: t.sections.today },
    { href: "/plan", label: t.sections.comingUp },
    { href: "/plan/weekend", label: t.sections.weekend },
  ];
}

/**
 * The sections of a tab, at the top of each of its pages: Plan holds Today,
 * Coming up and the Weekend; Budget holds its lines and the vendors behind
 * them. Same control on a phone and on desktop.
 */
export function SectionTabs({ sections }: { sections: Section[] }) {
  const path = usePathname() ?? "";
  const t = useT();
  return (
    <nav
      aria-label={t.sections.label}
      style={{
        display: "flex",
        gap: 4,
        background: alpha(T.ink, 0.05),
        borderRadius: 14,
        padding: 4,
        marginBottom: 18,
      }}
    >
      {sections.map((s) => {
        const on = path === s.href;
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={on ? "page" : undefined}
            style={{
              flex: 1,
              minWidth: 0,
              textAlign: "center",
              borderRadius: 11,
              padding: "9px 4px",
              fontWeight: 600,
              fontSize: 13,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              textDecoration: "none",
              background: on ? T.white : "transparent",
              color: on ? T.ink : T.muted2,
              boxShadow: on ? `0 2px 6px ${alpha(T.ink, 0.06)}` : "none",
            }}
          >
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Plan: today, what's coming, the weekend. */
export function PlanSections() {
  const t = useT();
  return (
    <SectionTabs sections={planSections(t)} />
  );
}

/** Budget: the lines, and the vendors behind them. */
export function BudgetSections() {
  const t = useT();
  return (
    <SectionTabs
      sections={[
        { href: "/plan/budget", label: t.sections.budgetLines },
        { href: "/vendors", label: t.sections.vendors },
      ]}
    />
  );
}
