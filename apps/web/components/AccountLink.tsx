"use client";

import React from "react";
import Link from "next/link";
import { T, alpha } from "@/lib/theme";
import { useProfile } from "@/lib/profile";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { initial } from "@/lib/format";

/**
 * The way into the account area from the header of each top-level page on a
 * phone, where the tab bar has no room for it. Hidden on desktop, where the
 * rail carries the same avatar.
 */
export function AccountLink() {
  const { profile } = useProfile();
  const { wedding } = useWedding();
  const t = useT();
  const name = profile?.full_name || wedding?.partner_one || t.account.title;

  return (
    <Link
      href="/account"
      aria-label={t.account.title}
      title={name}
      className="u-phone-only"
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
      <span className="u-serif" style={{ fontWeight: 600, fontSize: 19, color: T.accentInk }}>
        {initial(name)}
      </span>
    </Link>
  );
}
