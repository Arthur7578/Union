"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CompareView } from "@/components/budget/compare";
import { BudgetAlerts, BudgetLoading } from "@/components/budget/ui";
import { ChevronLeft } from "@/components/icons";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** Budget › Compare vendors. What is compared is in the address (?on=, ?with=),
 *  so coming back from an offer finds it as it was. */
export default function ComparePage() {
  return (
    <Suspense>
      <Compare />
    </Suspense>
  );
}

function Compare() {
  const { wedding } = useWedding();
  const t = useT().compare;
  const router = useRouter();
  const params = useSearchParams();
  const hook = useBudget(wedding?.id);
  // Held here too: the address follows a moment later, and two quick taps must
  // both count.
  const [view, setView] = useState<{ on: string | null; picked: string[] }>(() => ({ on: params.get("on"), picked: params.get("with")?.split(",").filter(Boolean) ?? [] }));
  if (!wedding) return null;
  const { budget, actions } = hook;
  const go = (on: string | null, ids: string[]) => {
    setView({ on, picked: ids });
    const query = new URLSearchParams({ ...(on && { on }), ...(ids.length && { with: ids.join() }) }).toString();
    router.replace(query ? `/vendors/compare?${query}` : "/vendors/compare", { scroll: false });
  };
  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <Link href="/vendors" className="ds-back" aria-label={t.back} style={{ marginBottom: 14 }}>
          <ChevronLeft size={20} />
        </Link>
        <header className="ds-header">
          <h1 className="ds-h1">{t.title}</h1>
        </header>
        <p className="ds-sub">{t.lead}</p>
        <BudgetAlerts budget={hook} />
        {!budget && !hook.loadFailed && <BudgetLoading />}
      </div>
      {budget && actions && (
        <CompareView budget={budget} actions={actions} {...view} onGo={go} />
      )}
    </main>
  );
}
