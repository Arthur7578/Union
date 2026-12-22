"use client";

import React from "react";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { GuestsHeader } from "../GuestsHeader";
import { SegmentLinks } from "../SegmentLinks";
import { useGuestAttention, useGuests } from "../useGuests";

/**
 * Guests › Hosting ("Accueil" in French): where guests sit, at the ceremony and the
 * reception, and where they sleep, over however many days the wedding lasts.
 */
export default function GuestsHostingPage() {
  const t = useT();
  const { wedding } = useWedding();
  const { guests } = useGuests(wedding?.id);
  const { items } = useGuestAttention(wedding?.id, guests);
  if (!wedding) return null;
  const tools = t.guests.tools;
  const h = t.guests.hub;
  const unseated = items?.find((i) => i.kind === "unseated");
  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <GuestsHeader current="hosting" />
        <SegmentLinks
          groups={[
            {
              id: "hosting",
              title: h.segHostingTitle,
              links: [
                {
                  href: "/guests/seating",
                  label: tools.seatingLabel,
                  sub: tools.seatingSub,
                  alert: unseated && unseated.kind === "unseated" ? h.unseatedMeta(unseated.count) : undefined,
                },
                { href: "/guests/ceremony", label: tools.ceremonyLabel, sub: tools.ceremonySub },
                { href: "/guests/stays", label: tools.staysLabel, sub: tools.staysSub },
                { href: "/guests/catering", label: tools.cateringLabel, sub: tools.cateringSub },
              ],
            },
          ]}
        />
      </div>
    </main>
  );
}
