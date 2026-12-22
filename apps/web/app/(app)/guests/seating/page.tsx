"use client";

import React, { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useWedding } from "@/lib/wedding";
import { useT } from "@/lib/i18n/client";
import { GuideView } from "./GuideView";
import { ProposalView } from "./ProposalView";
import { RoomView } from "./RoomView";
import { ShareView } from "./ShareView";
import { TableView } from "./TableView";
import { TablesView } from "./TablesView";
import { WishesView } from "./WishesView";
import { SeatingProvider, type Seating } from "./context";
import { Notice } from "./ui";
import { useSeatingPlan } from "./useSeatingPlan";

/**
 * Guests › Hosting › Seating plan (issue #175, docs/specs/175). One page, its
 * views in the address (?view=, ?table=) so the phone's back button works, and
 * one plan in memory shared by all of them.
 */
export default function SeatingPage() {
  return (
    <Suspense>
      <SeatingModule />
    </Suspense>
  );
}

function SeatingModule() {
  const t = useT().seating;
  const { wedding } = useWedding();
  const params = useSearchParams();
  const store = useSeatingPlan(wedding, { conflict: t.conflict, groupFailed: t.guide.groupFailed, countsFailed: t.counts.failed });
  const { state, people, diets, counts, saveFailed, failed, reload, retrySave } = store;

  const value = useMemo<Seating | null>(() => {
    if (!state) return null;
    const status = (id: string) => people.get(id)?.status ?? "pending";
    return {
      ...store,
      s: state,
      plan: state.plan,
      t,
      status,
      name: (id) => people.get(id)?.name ?? "",
      detail: (id) => {
        const st = status(id);
        if (st !== "attending") return t.status[st];
        return diets.get(id) ?? (people.get(id)?.isChild ? t.child : "");
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store is rebuilt each render; these are what it holds
  }, [state, people, diets, counts, saveFailed, store.notice, t]);

  if (!wedding) return null;
  const table = params.get("table");
  const view = params.get("view");
  const step = Math.min(4, Math.max(0, Number(params.get("step") ?? 1) - 1 || 0));

  return (
    <main className="u-main ds ds-wide">
      {failed ? (
        <div className="ds-note" role="alert">
          <div>{t.loadFailed}</div>
          <button type="button" className="ds-link" onClick={reload}>{t.retry}</button>
        </div>
      ) : !value ? (
        <div aria-busy="true" aria-label={t.loading}>
          <span className="ds-skeleton" style={{ height: 34, width: 190, marginBottom: 20 }} />
          <span className="ds-skeleton" style={{ height: 48, borderRadius: 14, marginBottom: 20 }} />
          {[0, 1, 2].map((i) => (
            <span key={i} className="ds-skeleton" style={{ height: 104, borderRadius: 20, marginBottom: 10 }} />
          ))}
        </div>
      ) : (
        <SeatingProvider value={value}>
          {saveFailed && (
            <div className="ds-note" role="alert">
              <div>{t.saveFailed}</div>
              <button type="button" className="ds-link" onClick={retrySave}>{t.retry}</button>
            </div>
          )}
          {table ? <TableView key={table} id={table} />
            : view === "room" ? <RoomView />
            : view === "guide" ? <GuideView step={step} />
            : view === "proposal" ? <ProposalView />
            : view === "wishes" ? <WishesView />
            : view === "share" ? <ShareView />
            : <TablesView />}
          <Notice />
        </SeatingProvider>
      )}
    </main>
  );
}
