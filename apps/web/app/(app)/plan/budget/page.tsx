"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { LineForm } from "@/components/budget/forms";
import { BudgetLines, BudgetSummary, useIdeas } from "@/components/budget/lines";
import { BudgetAlerts, BudgetLoading } from "@/components/budget/ui";
import type { Budget } from "@union/shared";
import { useT } from "@/lib/i18n/client";
import { useBudget, type LineDraft } from "@/lib/useBudget";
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
            <Ideas budget={budget} title={t.ideasTitle} onPick={add} />
          </>
        ) : (
          <section className="ds-card">
            <h2 className="ds-lede" style={{ margin: 0 }}>{t.emptyTitle}</h2>
            <p className="ds-quiet">{t.emptyBody}</p>
            <Ideas budget={budget} onPick={add} />
            <button type="button" className="ds-link" onClick={() => setAdding(true)}>{t.otherLine}</button>
          </section>
        )}
      </div>
      {adding && budget && (
        <LineForm budget={budget} onSave={add} onClose={() => setAdding(false)} />
      )}
    </main>
  );
}

/** Lines most weddings have and this one does not yet, one tap away. */
function Ideas({ budget, title, onPick }: { budget: Budget; title?: string; onPick: (draft: LineDraft) => void }) {
  const ideas = useIdeas(budget);
  if (!ideas.length) return null;
  return (
    <section aria-label={title} style={title ? { marginTop: 28 } : undefined}>
      {title && <h2 className="ds-h2" style={{ margin: "0 2px 0" }}>{title}</h2>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: title ? "10px 0 0" : "16px 0 8px" }}>
        {ideas.map(({ name, service }) => (
          <button key={name} type="button" className="ds-btn is-ghost" onClick={() => onPick({ name, service, category: null, quantity: 1 })}>{name}</button>
        ))}
      </div>
    </section>
  );
}
