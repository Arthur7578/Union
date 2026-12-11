"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "@/components/icons";

export type SegmentLink = { href: string; label: string; sub?: string; alert?: string };
export type SegmentGroup = { id: string; title: string; links: SegmentLink[] };

/** A segment's pages as grouped rows: label, what it is for, and a count when one helps. */
export function SegmentLinks({ groups }: { groups: SegmentGroup[] }) {
  return (
    <>
      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`ds-seg-${g.id}`}>
          <h2 id={`ds-seg-${g.id}`} className="ds-h2">
            {g.title}
          </h2>
          <ul role="list" className="ds-group">
            {g.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="ds-row">
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="ds-row-title">{l.label}</span>
                    {l.sub && <span className="ds-row-sub">{l.sub}</span>}
                    {l.alert && <span className="ds-row-sub ds-status is-pending">{l.alert}</span>}
                  </span>
                  <span className="ds-chev">
                    <ChevronRight stroke="currentColor" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
