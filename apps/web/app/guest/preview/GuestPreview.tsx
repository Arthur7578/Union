"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { GuestPageTemplate, GuestPaper } from "@union/shared";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n/client";
import { organiserGate } from "@/lib/organiserGate";
import { chooseThenPreview } from "@/lib/returnTo";
import { previewRsvpNote } from "@/lib/rsvpNotes";
import { getBrowserSupabase } from "@/lib/supabaseClient";
import { G } from "@/lib/theme";
import { useWedding } from "@/lib/wedding";
import { demoInvitation } from "../[token]/demoInvitation";
import { GuestEntry } from "../[token]/GuestEntry";
import { rsvpWindowOf } from "../[token]/rsvpWindow";
import type { DBInvitation } from "../[token]/page";
import { loadOwnPage } from "./loadOwnPage";
import { PreviewBar } from "./PreviewBar";

type Props = {
  /** The look to try; null for the couple's own choice. */
  look: GuestPageTemplate | null;
  /** The paper on trial, when the couple came to compare papers. */
  paper: GuestPaper | null;
  /** The look filled by a fictional couple, rather than their own page. */
  sample: boolean;
};

/** See page.tsx. What is said to the organiser stays in the bar: the page
 *  itself holds nothing a guest would not see. */
export function GuestPreview({ look, paper, sample }: Props) {
  const { t } = useLocale();
  const copy = t.guests.modules;
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const { wedding, invitedWeddingId, needsSelection, loading: weddingLoading } = useWedding();
  const [paperNow, setPaper] = useState(paper);
  const [own, setOwn] = useState<DBInvitation | "error" | null>(null);
  const example = useMemo(
    () => (sample ? demoInvitation(look ?? "classic", copy.previewGuestName) : null),
    [sample, look, copy.previewGuestName],
  );

  // A fictional couple needs no wedding of theirs; the page of their own does,
  // and a tab opened on this address knows none yet when they have several.
  const gate = organiserGate({
    authLoading,
    signedIn: Boolean(session),
    weddingLoading: !sample && weddingLoading,
    invited: !sample && Boolean(invitedWeddingId),
    hasWedding: sample || Boolean(wedding),
    needsSelection,
  });
  useEffect(() => {
    if (gate) router.replace(gate === "/choose-wedding" ? chooseThenPreview(window.location.search) : gate);
  }, [gate, router]);

  useEffect(() => {
    if (sample || !wedding) return;
    let live = true;
    loadOwnPage(getBrowserSupabase(), wedding, look, copy.previewGuestName)
      .catch((e) => {
        console.error("Failed to load the preview:", e);
        return null;
      })
      .then((invitation) => live && setOwn(invitation ?? "error"));
    return () => {
      live = false;
    };
  }, [sample, wedding, look, copy.previewGuestName]);

  const invitation = !session ? null : sample ? example : own;
  const ready = invitation && invitation !== "error" ? invitation : null;
  const note = ready && !sample ? previewRsvpNote(rsvpWindowOf(ready.rsvp_form), copy) : null;

  return (
    <>
      <PreviewBar
        sample={sample}
        note={note ? { text: note, href: ready?.rsvp_form?.id ? `/guests/forms/${ready.rsvp_form.id}` : "/guests/forms" } : null}
        paper={paperNow ? { value: paperNow, onChange: setPaper } : null}
      />
      {ready ? (
        // The email question shows here whatever is on file: the couple sees
        // everything a guest can be asked (#77). Demo mode saves nothing.
        <GuestEntry token="demo" invitation={ready} isDemo emailMissing preview template={look} paper={paperNow} />
      ) : invitation === "error" ? (
        <main style={{ minHeight: "calc(100vh - var(--pv, 0px))", display: "grid", placeItems: "center", padding: 24, background: G.bg, color: G.ink }}>
          <div style={{ maxWidth: 420, textAlign: "center" }}>
            <p role="alert">{copy.previewError}</p>
          </div>
        </main>
      ) : (
        <main className="u-main">
          <Loading />
        </main>
      )}
    </>
  );
}
