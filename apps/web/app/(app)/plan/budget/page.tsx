"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { LineForm } from "@/components/budget/forms";
import { BudgetLines, BudgetSummary, useIdeas } from "@/components/budget/lines";
import { UnionNotes } from "@/components/budget/notes";
import { SortForm, TargetForm, ThemeForm, ThemesSheet } from "@/components/budget/themes";
import { SupplyForm } from "@/components/budget/supply";
import { BudgetAlerts, BudgetLoading, ToastArea, useToast } from "@/components/budget/ui";
import type { Budget } from "@union/shared";
import { useT } from "@/lib/i18n/client";
import { useBudget, type LineDraft } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

type Open = { show: "line" | "target" | "sort" | "themes" | "supply" } | { show: "theme"; name: string | null; back?: boolean };

/** Budget › By line: what is committed, then every line and where it stands. */
export default function BudgetPage() {
  const { wedding } = useWedding();
  const all = useT();
  const t = all.budget;
  const router = useRouter();
  const hook = useBudget(wedding?.id);
  const { budget, actions } = hook;
  const [open, setOpen] = useState<Open | null>(null);
  const { toast, say, hush } = useToast();
  const close = () => setOpen(null);
  // A theme opened from the list of themes goes back to it.
  const leaveTheme = () => setOpen(open?.show === "theme" && open.back ? { show: "themes" } : null);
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
            <button type="button" className="ds-btn is-ghost is-small" onClick={() => setOpen({ show: "line" })}>{t.addLine}</button>
          )}
        </header>
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : budget.lines.length || budget.categories.length || budget.target !== null ? (
          <>
            <BudgetSummary budget={budget} onTarget={() => setOpen({ show: "target" })} />
            <UnionNotes budget={budget} onTarget={() => setOpen({ show: "target" })} onTheme={(name) => setOpen({ show: "theme", name })} />
            <BudgetLines budget={budget} onTheme={(name) => setOpen({ show: "theme", name })} onSort={() => setOpen({ show: "sort" })} onSupply={() => setOpen({ show: "supply" })} onThemes={() => setOpen(budget.categories.length ? { show: "themes" } : { show: "theme", name: null })} />
            <Ideas budget={budget} title={t.ideasTitle} onPick={add} />
          </>
        ) : (
          <>
          <section className="ds-card" style={{ marginBottom: 20 }}>
            <h2 className="ds-lede" style={{ margin: 0 }}>{t.emptyTitle}</h2>
            <p className="ds-quiet">{t.emptyBody}</p>
            <Ideas budget={budget} onPick={add} />
            <button type="button" className="ds-link" onClick={() => setOpen({ show: "line" })}>{t.otherLine}</button>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0 20px" }}>
              <button type="button" className="ds-link" onClick={() => setOpen({ show: "target" })}>{t.targetSet}</button>
              <button type="button" className="ds-link" onClick={() => setOpen({ show: "theme", name: null })}>{t.addTheme}</button>
            </div>
          </section>
          <UnionNotes budget={budget} />
          </>
        )}
      </div>
      {budget && open?.show === "line" && <LineForm budget={budget} onSave={add} onClose={close} />}
      {budget && actions && open?.show === "target" && (
        <TargetForm target={budget.target} onClose={close} onSave={(target) => { actions.setTarget(target); close(); }} />
      )}
      {budget && actions && open?.show === "sort" && (
        <SortForm budget={budget} onClose={close} onSave={(ids, category, momentIds) => { actions.fileLines(ids, category, momentIds); close(); }} />
      )}
      {budget && actions && open?.show === "supply" && (
        <SupplyForm
          budget={budget}
          onClose={close}
          onSave={(ids, status, name) => {
            const undo = [status && actions.setSupply(ids, status), name && actions.assign(ids, name)];
            say(all.supply.updated(ids.length), () => undo.forEach((back) => back && back()));
            close();
          }}
        />
      )}
      {budget && open?.show === "themes" && (
        <ThemesSheet budget={budget} onClose={close} onTheme={(name) => setOpen({ show: "theme", name, back: true })} />
      )}
      {budget && actions && open?.show === "theme" && (
        <ThemeForm
          budget={budget}
          theme={budget.categories.find((c) => c.name === open.name)}
          onClose={leaveTheme}
          onSave={(theme) => { actions.saveCategory(open.name, theme); leaveTheme(); }}
          onRemove={(to) => { if (open.name !== null) actions.removeCategory(open.name, to); leaveTheme(); }}
        />
      )}
      <ToastArea toast={toast} hush={hush} />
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
          <button key={name} type="button" className="ds-btn is-ghost" onClick={() => onPick({ name, service, category: null, quantity: 1, planned_amount: null, handled_by: null, moment_ids: [] })}>{name}</button>
        ))}
      </div>
    </section>
  );
}
