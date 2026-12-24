"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { LineForm, type LineDraft } from "@/components/budget/forms";
import { BudgetLines, BudgetSummary, categoriesOf } from "@/components/budget/lines";
import { BudgetAlerts, BudgetLoading } from "@/components/budget/ui";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** Budget › By line: what is committed, then every line and where it stands. */
export default function BudgetPage() {
  const { wedding } = useWedding();
  const all = useT();
  const t = all.budget;
  const router = useRouter();
  const hook = useBudget(wedding?.id);
  const { budget, actions } = hook;
  const [adding, setAdding] = useState(false);
  if (!wedding) return null;

  const add = (draft: LineDraft) => {
    const id = actions?.addLine(draft);
    if (id) router.push(`/plan/budget/${id}`);
  };

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={budgetSections(all)} />
        <header className="ds-header" style={{ alignItems: "center" }}>
          <h1 className="ds-h1">{t.title}</h1>
          {budget && (
            <button type="button" className="ds-btn is-ghost is-small" onClick={() => setAdding(true)}>{t.addLine}</button>
          )}
        </header>
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : budget.lines.length ? (
          <>
            <BudgetSummary budget={budget} />
            <BudgetLines budget={budget} />
          </>
        ) : (
          <section className="ds-card">
            <h2 className="ds-lede" style={{ margin: 0 }}>{t.emptyTitle}</h2>
            <p className="ds-quiet">{t.emptyBody}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "16px 0 8px" }}>
              {t.ideas.map((name) => (
                <button key={name} type="button" className="ds-btn is-ghost" onClick={() => add({ name, category: null, quantity: 1 })}>{name}</button>
              ))}
            </div>
            <button type="button" className="ds-link" onClick={() => setAdding(true)}>{t.otherLine}</button>
          </section>
        )}
      </div>
      {adding && budget && (
        <LineForm categories={categoriesOf(budget)} onSave={add} onClose={() => setAdding(false)} />
      )}
    </main>
  );
}
