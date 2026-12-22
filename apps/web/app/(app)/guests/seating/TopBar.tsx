"use client";

import React from "react";
import Link from "next/link";
import { seatingHref, useSeating } from "./context";
import { Head, Icon } from "./ui";

/** Title, "pass on", and the two ways to look at the plan. */
export function TopBar({ current }: { current: "tables" | "room" }) {
  const { t } = useSeating();
  return (
    <>
      <Head
        title={t.title}
        back="/guests/hosting"
        right={
          <Link href={seatingHref.share} className="ds-back" aria-label={t.home.share}>
            <Icon name="send" />
          </Link>
        }
      />
      <nav className="ds-segments" aria-label={t.tabs.label}>
        {(["tables", "room"] as const).map((k) => (
          <Link key={k} href={seatingHref[k]} aria-current={current === k ? "page" : undefined}>
            {t.tabs[k]}
          </Link>
        ))}
      </nav>
    </>
  );
}
