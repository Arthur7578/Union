"use client";

import React from "react";
import { useParams, useSearchParams } from "next/navigation";
import { supplierDeals } from "@union/shared";
import { T, alpha } from "@/lib/theme";
import { BackHeader } from "@/components/BackHeader";
import { DemoBanner } from "@/components/SampleBadge";
import { Button } from "@/components/ui";
import { Spark, UpArrow } from "@/components/icons";
import { getSample } from "@/lib/sample";
import { useLocale } from "@/lib/i18n/client";
import { price } from "@/lib/format";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** The conversation Union will have with a vendor. A sample for now: opened
 *  from one of the couple's own vendors, or from one of their offers
 *  (`?offer=`), it says whose it will be and that nothing was sent. */
export default function VendorConversationPage() {
  const params = useParams<{ id: string }>();
  const offerId = useSearchParams()?.get("offer");
  const { t, locale } = useLocale();
  const { wedding } = useWedding();
  const { budget } = useBudget(wedding?.id);
  const sample = getSample(t);
  const vendor = sample.vendors.find((v) => v.id === params?.id);
  const deal = budget ? supplierDeals(budget).find((d) => d.supplier.id === params?.id) : undefined;
  const offer = deal?.offers.find((o) => o.quote.id === offerId);
  const about = offer && [
    offer.quote.name ?? offer.lines.map((l) => l.name).join(", "),
    offer.cents === null ? t.budget.toAsk : price(offer.cents, locale),
  ].join(" · ");

  return (
    <main className="u-main">
      <DemoBanner>{deal && t.budget.chatSample(deal.supplier.name)}</DemoBanner>
      <BackHeader
        title={vendor?.name ?? deal?.supplier.name ?? t.budget.chat}
        subtitle={vendor ? t.vendors.isNegotiating(vendor.category) : about}
        fallback={deal ? `/vendors/${deal.supplier.id}` : "/vendors"}
        right={vendor &&
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              background: T.amberBg,
              borderRadius: 20,
              padding: "5px 10px",
            }}
          >
            <span
              style={{ width: 6, height: 6, borderRadius: "50%", background: T.amber }}
            />
            <span style={{ fontWeight: 600, fontSize: 11, color: T.amberInk }}>
              {t.common.live}
            </span>
          </span>
        }
      />

      <div style={{ textAlign: "center", margin: "2px 0 10px" }}>
        <span style={{ fontWeight: 500, fontSize: 11.5, color: T.label }}>
          {t.vendors.openedOnYourBehalf}
        </span>
      </div>

      {/* Chat thread */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {sample.negotiation.map((turn, i) => {
          const mine = turn.from === "union";
          return (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: mine ? "flex-end" : "flex-start",
                gap: 5,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: mine ? "0 4px 0 0" : "0 0 0 4px",
                }}
              >
                {mine ? (
                  <Spark size={12} color={T.accent} />
                ) : (
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: "50%",
                      background: T.accentPink,
                      color: T.accentInk,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: T.serif,
                      fontWeight: 600,
                      fontSize: 10,
                    }}
                  >
                    {turn.who.charAt(0)}
                  </span>
                )}
                <span
                  style={{
                    fontWeight: 600,
                    fontSize: 10,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: mine ? T.accent : T.faint,
                  }}
                >
                  {turn.who}
                </span>
              </div>
              <div
                style={{
                  maxWidth: "82%",
                  background: mine ? T.accentSoft : T.surface,
                  border: `1px solid ${mine ? T.accentBorder : T.line2}`,
                  borderRadius: mine ? "20px 20px 6px 20px" : "20px 20px 20px 6px",
                  padding: "12px 15px",
                  fontSize: 14,
                  lineHeight: 1.5,
                  color: T.ink,
                }}
                dangerouslySetInnerHTML={{ __html: bold(turn.text) }}
              />
            </div>
          );
        })}
      </div>

      {/* Agreed summary */}
      <div
        style={{
          marginTop: 22,
          borderRadius: 22,
          background: T.heroGradient,
          padding: 18,
          boxShadow: `inset 0 1px 0 ${alpha(T.white, 0.7)}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span
            style={{ width: 7, height: 7, borderRadius: "50%", background: T.green }}
          />
          <span
            style={{
              fontWeight: 600,
              fontSize: 11,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: T.greenInk,
            }}
          >
            {t.vendors.agreedLabel}
          </span>
        </div>
        <div
          className="u-serif"
          style={{ fontWeight: 600, fontSize: 30, lineHeight: 1, color: T.ink, marginTop: 10 }}
        >
          $3,300{" "}
          <span
            style={{
              fontSize: 16,
              color: T.faint,
              fontWeight: 500,
              textDecoration: "line-through",
            }}
          >
            $3,840
          </span>
        </div>
        <div style={{ fontSize: 13.5, lineHeight: 1.5, color: T.ink2, marginTop: 8 }}>
          {t.vendors.agreedBody.before}{" "}
          <b style={{ color: T.greenInk }}>{t.vendors.agreedBody.strong}</b>
          {t.vendors.agreedBody.after}
        </div>
        <Button style={{ width: "100%", marginTop: 14 }}>
          {t.vendors.approveDeposit}
        </Button>
      </div>

      {/* Composer (sample) */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 18 }}>
        <div
          style={{
            flex: 1,
            height: 46,
            borderRadius: 23,
            background: T.white,
            border: `1px solid ${T.line3}`,
            display: "flex",
            alignItems: "center",
            padding: "0 17px",
            fontSize: 14,
            color: T.label,
          }}
        >
          {t.vendors.composerPlaceholder}
        </div>
        <span
          style={{
            width: 46,
            height: 46,
            borderRadius: "50%",
            background: T.accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <UpArrow />
        </span>
      </div>
    </main>
  );
}

/** Minimal **bold** rendering for the sample chat copy. */
function bold(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}
