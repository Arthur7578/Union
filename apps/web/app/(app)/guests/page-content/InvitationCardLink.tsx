"use client";

import Link from "next/link";
import { ChevronRight } from "@/components/icons";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";

/**
 * The way to the invitation card's text, first among the page's content since
 * guests open it first. Shown under the classic look only, the one that opens
 * on that card (opensOnInvitationCard).
 */
export function InvitationCardLink() {
  const t = useT().guests.pageContent;
  return (
    <Link
      href="/guests/faire-part"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        minHeight: 44,
        background: T.surface,
        border: `1px solid ${T.line3}`,
        borderRadius: 18,
        padding: "14px 16px",
        marginBottom: 16,
        color: T.ink,
        textDecoration: "none",
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="u-serif" style={{ display: "block", fontSize: 22, fontWeight: 600 }}>
          {t.invitationCardTitle}
        </span>
        <span style={{ display: "block", marginTop: 4, fontSize: 13.5, color: T.muted }}>{t.invitationCardSub}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
