"use client";

import React from "react";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { GuestsHeader } from "../GuestsHeader";
import { SegmentLinks } from "../SegmentLinks";

/**
 * Guests › Invitation: what guests see when they open their invitation, and
 * how it reaches them.
 */
export default function GuestsInvitationPage() {
  const t = useT();
  const { wedding } = useWedding();
  if (!wedding) return null;
  const tools = t.guests.tools;
  const h = t.guests.hub;
  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <GuestsHeader current="invitation" />
        <SegmentLinks
          groups={[
            {
              id: "see",
              title: h.whatGuestsSee,
              links: [
                { href: "/guests/faire-part", label: tools.fairePartLabel, sub: tools.fairePartSub },
                { href: "/guests/page-content", label: tools.pageContentLabel, sub: tools.pageContentSub },
                { href: "/guests/modules", label: tools.modulesLabel, sub: tools.modulesSub },
                { href: "/guests/forms", label: tools.formsLabel, sub: tools.formsSub },
                { href: "/guests/permissions", label: tools.permissionsLabel, sub: tools.permissionsSub },
              ],
            },
            {
              id: "send",
              title: h.stageSending,
              links: [
                { href: "/guests/group-link", label: tools.groupLinkLabel, sub: tools.groupLinkSub },
                { href: "/guests/sms-template", label: tools.smsTemplateLabel, sub: tools.smsTemplateSub },
              ],
            },
          ]}
        />
      </div>
    </main>
  );
}
