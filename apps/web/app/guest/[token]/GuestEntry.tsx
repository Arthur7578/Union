"use client";

import { WelcomeGate } from "@/components/guest/WelcomeGate";
import { guestPlaceFields } from "@/lib/guestAddress";
import { readFairePartCopy } from "@/lib/fairePart";
import { guestPageTemplate, guestPaper, isGuestPageTemplate } from "@union/shared";
import { CartonPage } from "./carton/CartonPage";
import { GuestPortal } from "./GuestPortal";
import { MedallionPage } from "./medallion/MedallionPage";
import { ProvencePage } from "./provence/ProvencePage";
import { shownParts } from "./pageParts";
import type { DBInvitation } from "./page";

/**
 * What a guest passes through on their personal link: the invitation first,
 * then the wedding page. The link itself says who the guest is (the couple sent it to
 * them), so there is no identity step, and nothing here asks for an email: a
 * guest without one is asked when they reply (see ReplyEmailField), and a
 * personal link never requires it.
 */
export function GuestEntry({
  token,
  invitation,
  isDemo,
  emailMissing,
  preview = false,
  template,
  paper,
}: {
  token: string;
  invitation: DBInvitation;
  isDemo: boolean;
  emailMissing: boolean;
  /** The organiser's "see as a guest" preview (with isDemo: nothing is saved). */
  preview?: boolean;
  /** A template to try instead of the couple's choice (`?template=`). */
  template?: string | null;
  /** A paper to try for the classic design (`?paper=`): the fine grain unless it names another paper on trial. */
  paper?: string | null;
}) {
  const chosen = isGuestPageTemplate(template) ? template : guestPageTemplate(invitation.guest_page);
  // The medallion opens on its own cover (the date forming), not on the envelope.
  if (chosen === "medallion") {
    return <MedallionPage token={token} invitation={invitation} isDemo={isDemo} emailMissing={emailMissing} preview={preview} />;
  }
  // The carton opens on the date too, then turns the photo into the card.
  if (chosen === "carton") {
    return <CartonPage token={token} invitation={invitation} isDemo={isDemo} emailMissing={emailMissing} preview={preview} />;
  }
  // Provence is a page of its own, made for one wedding.
  if (chosen === "provence") {
    return <ProvencePage token={token} invitation={invitation} isDemo={isDemo} emailMissing={emailMissing} />;
  }
  // The paper is a wrapper the stylesheets read (FairePartEnvelope.css, GuestPortal.css); it takes no box.
  return (
    <div data-paper={guestPaper(paper)} style={{ display: "contents" }}>
      <WelcomeGate
        token={token}
        isDemo={isDemo}
        seen={Boolean(invitation.guest.welcome_seen_at)}
        guestName={invitation.guest.first_name}
        partnerOne={invitation.wedding.partner_one}
        partnerTwo={invitation.wedding.partner_two}
        firstDay={invitation.wedding.first_day}
        lastDay={invitation.wedding.last_day}
        place={guestPlaceFields(invitation.wedding)}
        copy={readFairePartCopy(invitation.wedding.faire_part_copy)}
        hasPage={shownParts(invitation).length > 0}
      >
        <GuestPortal
          token={token}
          invitation={invitation}
          isDemo={isDemo}
          emailMissing={emailMissing}
          preview={preview}
        />
      </WelcomeGate>
    </div>
  );
}
