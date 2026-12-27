"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { LineDetail } from "@/components/budget/LineDetail";
import { BudgetAlerts, BudgetLoading } from "@/components/budget/ui";
import { ChevronLeft } from "@/components/icons";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** One budget line and its quotes. */
export default function BudgetLinePage() {
  const { id } = useParams<{ id: string }>();
  const { wedding } = useWedding();
  const t = useT().budget;
  const hook = useBudget(wedding?.id);
  if (!wedding) return null;
  const { budget, actions } = hook;
  const line = budget?.lines.find((l) => l.id === id);
  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <Link href="/plan/budget" className="ds-back" aria-label={t.back} style={{ marginBottom: 14 }}>
          <ChevronLeft size={20} />
        </Link>
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : line && actions ? (
          <LineDetail key={line.id} budget={budget} line={line} actions={actions} />
        ) : (
          <p className="ds-quiet">
            {t.lineGone} <Link href="/plan/budget" className="ds-link">{t.back}</Link>
          </p>
        )}
      </div>
    </main>
  );
}
