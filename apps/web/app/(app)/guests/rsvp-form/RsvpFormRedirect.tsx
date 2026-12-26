"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { useWedding } from "@/lib/wedding";
import { fetchForms } from "@/lib/data";
import { BackHeader } from "@/components/BackHeader";
import { Loading } from "@/components/ui";

/**
 * Sends an old address on to the wedding's RSVP form editor (or the Forms hub
 * when it has none), so links and bookmarks keep working: /guests/rsvp-form,
 * and /guests/permissions since the plus-one and children defaults moved into
 * the RSVP form (docs/product/organiser-ia.md).
 */
export function RsvpFormRedirect() {
  const { wedding } = useWedding();
  const t = useT();
  const router = useRouter();

  useEffect(() => {
    if (!wedding) return;
    let ok = true;
    fetchForms(wedding.id)
      .then((forms) => {
        if (!ok) return;
        const rsvp = forms.find((f) => f.kind === "rsvp");
        router.replace(rsvp ? `/guests/forms/${rsvp.id}` : "/guests/forms");
      })
      .catch(() => ok && router.replace("/guests/forms"));
    return () => {
      ok = false;
    };
  }, [wedding, router]);

  return (
    <main className="u-main">
      <BackHeader title={t.forms.rsvpForm} fallback="/guests" />
      <Loading />
    </main>
  );
}
