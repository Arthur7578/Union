"use client";

import Link from "next/link";
import { lookShows, type GuestPageTemplate } from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { T } from "@/lib/theme";
import { useT } from "@/lib/i18n/client";
import { useLookWords } from "../lookWords";

/**
 * The way to the invitation card's text, first among the page's content since
 * guests open it first. A look that opens on a cover of its own does not show
 * the card: the link stays, and says so.
 */
export function InvitationCardLink({ template }: { template: GuestPageTemplate }) {
  const t = useT().guests.pageContent;
  const words = useLookWords();
  const shown = lookShows(template, "card");
  return (
    <Link
      href="/guests/faire-part"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        minHeight: 44,
        background: T.surface,
        border: `1px ${shown ? "solid" : "dashed"} ${T.line3}`,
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
        <span style={{ display: "block", marginTop: 4, fontSize: 13.5, color: T.muted }}>
          {shown ? words.partlyLong(template, "card") || t.invitationCardSub : words.hiddenLong(template, "card")}
        </span>
      </span>
      <ChevronRight />
    </Link>
  );
}
