"use client";

import React, { useState } from "react";
import Link from "next/link";
import { supplierDeals, type BudgetSupplier } from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { SupplierCard } from "@/components/budget/deals";
import { DeliveryForm } from "@/components/budget/forms";
import { BudgetAlerts, BudgetLoading, ToastArea, useToast } from "@/components/budget/ui";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** Budget › Vendors: who the quotes come from, and what is signed with each. */
export default function VendorsPage() {
  const { wedding } = useWedding();
  const all = useT();
  const t = all.budget;
  const hook = useBudget(wedding?.id);
  const { toast, say, hush } = useToast();
  const [delivery, setDelivery] = useState<BudgetSupplier | null>(null);
  if (!wedding) return null;
  const { budget, actions } = hook;
  const deals = budget ? supplierDeals(budget) : [];

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={budgetSections(all)} />
        <h1 className="ds-h1">{all.sections.vendors}</h1>
        {deals.length > 0 && <p className="ds-sub">{t.suppliersLead}</p>}
        <BudgetAlerts budget={hook} />
        {!budget || !actions ? (
          !hook.loadFailed && <BudgetLoading />
        ) : deals.length ? (
          <ul role="list" className="ds-group" style={{ marginTop: 18 }}>
            {deals.map((deal) => (
              <SupplierCard
                key={deal.supplier.id}
                deal={deal}
                onDelivery={() => setDelivery(deal.supplier)}
                onSign={() => {
                  const ids = deal.unsigned.map((l) => l.id);
                  actions.sign(deal);
                  say(t.signedToast(deal.supplier.name), () => actions.unsign(ids));
                }}
              />
            ))}
          </ul>
        ) : (
          <section className="ds-card" style={{ marginTop: 18 }}>
            <p className="ds-quiet" style={{ marginTop: 0 }}>{t.suppliersEmpty}</p>
            <Link href="/plan/budget" className="ds-btn">{t.toLines}</Link>
          </section>
        )}
        <p style={{ margin: "18px 2px 0" }}>
          <Link href="/union/photographer" className="ds-link">{t.setNewSearch}</Link>
        </p>
      </div>
      {delivery && (
        <DeliveryForm
          supplier={delivery}
          onClose={() => setDelivery(null)}
          onSave={(fee) => {
            actions?.setDelivery(delivery.id, fee);
            setDelivery(null);
          }}
        />
      )}
      <ToastArea toast={toast} hush={hush} />
    </main>
  );
}
