"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { StayPlace } from "./StayPlace";
import { StaysList } from "./StaysList";
import { useStays } from "./useStays";

/**
 * Guests › Hosting › Stays: the places guests can sleep, who sleeps in each,
 * and who still needs a bed. A place has its own view (?stay=<id>, ?stay=new)
 * so the phone's back button works; both share one copy of the data.
 */
export default function StaysPage() {
  return (
    <Suspense>
      <StaysModule />
    </Suspense>
  );
}

function StaysModule() {
  const t = useT().stays;
  const { wedding } = useWedding();
  const id = useSearchParams().get("stay");
  const s = useStays(wedding?.id, t);
  if (!wedding) return null;
  const stay = s.stays.find((x) => x.id === id);
  return (
    <main className="u-main ds ds-wide">
      {s.failed ? (
        <div className="ds-note" role="alert">
          <div>{t.loadFailed}</div>
          <button type="button" className="ds-link" onClick={() => void s.load()}>{t.retry}</button>
        </div>
      ) : !s.ready ? (
        <div aria-busy="true" aria-label={t.loading}>
          <span className="ds-skeleton" style={{ height: 34, width: 190, marginBottom: 20 }} />
          {[0, 1, 2].map((i) => (
            <span key={i} className="ds-skeleton" style={{ height: 150, borderRadius: 20, marginBottom: 12 }} />
          ))}
        </div>
      ) : stay ? (
        <StayPlace key={stay.id} s={s} stay={stay} />
      ) : id === "new" ? (
        <StayPlace s={s} />
      ) : (
        <StaysList s={s} />
      )}
      <div className="ds-toast-area" role="status">
        {s.notice && <div className="ds-toast" key={s.notice.id}><span>{s.notice.text}</span></div>}
      </div>
    </main>
  );
}
