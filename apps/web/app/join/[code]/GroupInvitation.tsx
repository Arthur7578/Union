"use client";

import { guestPageTemplate, guestPaper } from "@union/shared";
import { WelcomeGate } from "@/components/guest/WelcomeGate";
import { readFairePartCopy } from "@/lib/fairePart";
import { guestPlaceFields } from "@/lib/guestAddress";
import { opensOnInvitationCard } from "@/lib/guestLook";
import { CartonView } from "@/app/guest/[token]/carton/CartonPage";
import { ClassicView } from "@/app/guest/[token]/GuestPortal";
import { MedallionView } from "@/app/guest/[token]/medallion/MedallionPage";
import { ProvenceView } from "@/app/guest/[token]/provence/ProvencePage";
import { shownParts } from "@/app/guest/[token]/pageParts";
import type { WeddingPageData } from "@/app/guest/[token]/weddingPage";
import { useVisitorPage } from "./useVisitorPage";

type Props = { code: string; page: WeddingPageData };

/**
 * What the group link opens: the wedding page in the couple's look, opening as
 * a personal link does (the envelope, or the look's own cover), read without
 * saying who one is. The name is asked only to reply (useVisitorPage).
 */
export function GroupInvitation({ code, page }: Props) {
  const look = guestPageTemplate(page.guest_page);
  if (!opensOnInvitationCard(look)) return <Look code={code} page={page} />;
  const { wedding } = page;
  return (
    <div data-paper={guestPaper(null)} style={{ display: "contents" }}>
      <WelcomeGate
        partnerOne={wedding.partner_one}
        partnerTwo={wedding.partner_two}
        firstDay={wedding.first_day}
        lastDay={wedding.last_day}
        place={guestPlaceFields(wedding)}
        copy={readFairePartCopy(wedding.faire_part_copy)}
        hasPage={shownParts(page, look, "visitor").length > 0}
      >
        <Look code={code} page={page} />
      </WelcomeGate>
    </div>
  );
}

/** Inside the gate, whose choices it follows. */
function Look({ code, page }: Props) {
  const look = guestPageTemplate(page.guest_page);
  const state = useVisitorPage({ code, page, look });
  if (look === "medallion") return <MedallionView invitation={page} state={state} />;
  if (look === "carton") return <CartonView invitation={page} state={state} />;
  if (look === "provence") return <ProvenceView invitation={page} state={state} />;
  return <ClassicView invitation={page} state={state} />;
}
