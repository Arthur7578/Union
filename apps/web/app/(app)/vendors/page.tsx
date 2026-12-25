"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { canCompare, dealsByService, supplierDeals } from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { SupplierRow } from "@/components/budget/deals";
import { SupplierForm } from "@/components/budget/forms";
import { UnionNotes } from "@/components/budget/notes";
import { BudgetAlerts, BudgetLoading } from "@/components/budget/ui";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** Budget › Vendors: everyone the couple has in mind, under what they do. */
export default function VendorsPage() {
  const { wedding } = useWedding();
  const all = useT();
  const t = all.budget;
  const hook = useBudget(wedding?.id);
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  if (!wedding) return null;
  const { budget, actions } = hook;
  const deals = budget ? supplierDeals(budget) : [];

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={budgetSections(all)} />
        <header className="ds-header" style={{ alignItems: "center" }}>
          <h1 className="ds-h1">{all.sections.vendors}</h1>
          {deals.length > 0 && (
            <button type="button" className="ds-btn is-ghost is-small" aria-label={t.addSupplier} onClick={() => setAdding(true)}>{t.form.quoteAdd}</button>
          )}
        </header>
        {deals.length > 0 && <p className="ds-sub">{t.suppliersLead}</p>}
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : deals.length ? (
          <>
          <UnionNotes budget={budget} kinds={["payments_gap", "paid_open", "delivery_unknown"]} />
          {canCompare(budget) && <Link href="/vendors/compare" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, marginInline: 2 }}>{t.compare}</Link>}
          {dealsByService(deals).map((group) => {
            const name = group.service ? t.services[group.service] : t.noCategory;
            return (
              <section key={name} aria-label={name} style={{ marginTop: 20 }}>
                <h2 className="ds-h2" style={{ margin: "0 2px 8px" }}>{name}</h2>
                <ul role="list" className="ds-group">
                  {group.deals.map((d) => (
                    <SupplierRow key={d.supplier.id} deal={d} under={group.service} />
                  ))}
                </ul>
              </section>
            );
          })}
          </>
        ) : (
          <>
          <section className="ds-card" style={{ margin: "18px 0 20px" }}>
            <p className="ds-quiet" style={{ margin: "0 0 14px" }}>{t.suppliersEmpty}</p>
            <button type="button" className="ds-btn" onClick={() => setAdding(true)}>{t.addSupplier}</button>
          </section>
          <UnionNotes budget={budget} kinds={["payments_gap", "delivery_unknown"]} />
          </>
        )}
        <p style={{ margin: "18px 2px 0" }}>
          <Link href="/union/photographer" className="ds-link">{t.setNewSearch}</Link>
        </p>
      </div>

      {budget && actions && adding && (
        <SupplierForm
          suppliers={budget.suppliers}
          onClose={() => setAdding(false)}
          onSave={(draft) => router.push(`/vendors/${actions.saveSupplier(draft)}`)}
        />
      )}
    </main>
  );
}
