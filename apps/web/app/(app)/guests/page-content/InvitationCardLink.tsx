"use client";

import Link from "next/link";
import type { GuestPageTemplate } from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";

/**
 * The way to the invitation card's text, first among the page's content since
 * guests open it first. Only the classic look opens personal links on that
 * card, but the group link shows it whatever the look (app/join/[code]), so
 * under the other looks the row stays and says where the card is still read.
 */
export function InvitationCardLink({ template }: { template: GuestPageTemplate }) {
  const t = useT().guests;
  const sub =
    template === "classic"
      ? t.pageContent.invitationCardSub
      : t.pageContent.invitationCardGroupOnly(t.modules.templates[template].label);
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
          {t.pageContent.invitationCardTitle}
        </span>
        <span style={{ display: "block", marginTop: 4, fontSize: 13.5, color: T.muted }}>{sub}</span>
      </span>
      <ChevronRight />
    </Link>
  );
}
