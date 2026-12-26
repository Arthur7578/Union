"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import type { Section } from "./SectionTabs";

/** A tab's sections, each its own route, at the top of each of its pages
 *  (`ds-segments`, apps/web/DESIGN.md). Same control on a phone and on desktop. */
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
