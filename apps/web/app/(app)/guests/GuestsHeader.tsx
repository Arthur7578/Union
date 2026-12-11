"use client";

import React from "react";
import Link from "next/link";
import { PlusIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/client";

export type GuestsSegment = "list" | "invitation" | "hosting";

const SEGMENTS: Array<{ key: GuestsSegment; href: string }> = [
  { key: "list", href: "/guests" },
  { key: "invitation", href: "/guests/invitation" },
  { key: "hosting", href: "/guests/hosting" },
];

/**
 * The top of the Guests tab: its title, the one action that is always there
 * (add a guest), and its three segments, each a route of its own so a link
 * opens the same place on a phone and on desktop (docs/product/organiser-ia.md).
 */
export function GuestsHeader({ current }: { current: GuestsSegment }) {
  const t = useT();
  const labels: Record<GuestsSegment, string> = {
    list: t.guests.hub.segList,
    invitation: t.guests.hub.segInvitation,
    hosting: t.guests.hub.segHosting,
  };
  return (
    <>
      <header className="ds-header" style={{ alignItems: "center", marginBottom: 14 }}>
        <h1 className="ds-h1">{t.guests.title}</h1>
        <Link href="/guests/new" className={current === "list" ? "ds-btn" : "ds-btn is-ghost"}>
          <PlusIcon stroke="currentColor" />
          {t.guests.addShort}
        </Link>
      </header>
      <nav aria-label={t.guests.title} className="ds-segments">
        {SEGMENTS.map((s) => (
          <Link key={s.key} href={s.href} aria-current={s.key === current ? "page" : undefined}>
            {labels[s.key]}
          </Link>
        ))}
      </nav>
    </>
  );
}
