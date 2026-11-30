"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import type { Section } from "./SectionTabs";

/**
 * A tab's sections on a page migrated to design system v2 (`ds-segments`):
 * the same links and labels as SectionTabs, in the v2 look, so a migrated
 * page never mixes systems (apps/web/DESIGN.md).
 */
export function DsSectionTabs({ sections }: { sections: Section[] }) {
  const path = usePathname() ?? "";
  const t = useT();
  return (
    <nav aria-label={t.sections.label} className="ds-segments">
      {sections.map((s) => (
        <Link key={s.href} href={s.href} aria-current={path === s.href ? "page" : undefined}>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
