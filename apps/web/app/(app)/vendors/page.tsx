"use client";

import React, { useState } from "react";
import Link from "next/link";
import { dealsByService, supplierDeals, type BudgetQuote } from "@union/shared";
import { DsSectionTabs } from "@/components/DsSectionTabs";
import { budgetSections } from "@/components/SectionTabs";
import { SupplierRow, SupplierSheet } from "@/components/budget/deals";
import { QuoteForm, SupplierForm } from "@/components/budget/forms";
import { BudgetAlerts, BudgetLoading, ToastArea, useToast } from "@/components/budget/ui";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

type Open = { show: "new" } | { show: "supplier" | "edit" | "offer"; id: string; quote?: BudgetQuote };

/** Budget › Vendors: everyone the couple has in mind, under what they do. */
export default function VendorsPage() {
  const { wedding } = useWedding();
  const all = useT();
  const t = all.budget;
  const hook = useBudget(wedding?.id);
  const { toast, say, hush } = useToast();
  const [open, setOpen] = useState<Open | null>(null);
  if (!wedding) return null;
  const { budget, actions } = hook;
  const deals = budget ? supplierDeals(budget) : [];
  const deal = open && open.show !== "new" ? deals.find((d) => d.supplier.id === open.id) : undefined;
  const back = () => setOpen(deal ? { show: "supplier", id: deal.supplier.id } : null);

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <DsSectionTabs sections={budgetSections(all)} />
        <header className="ds-header" style={{ alignItems: "center" }}>
          <h1 className="ds-h1">{all.sections.vendors}</h1>
          {deals.length > 0 && (
            <button type="button" className="ds-btn is-ghost is-small" aria-label={t.addSupplier} onClick={() => setOpen({ show: "new" })}>{t.form.quoteAdd}</button>
          )}
        </header>
        {deals.length > 0 && <p className="ds-sub">{t.suppliersLead}</p>}
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : deals.length ? (
          dealsByService(deals).map((group) => {
            const name = group.service ? t.services[group.service] : t.noCategory;
            return (
              <section key={name} aria-label={name} style={{ marginTop: 20 }}>
                <h2 className="ds-h2" style={{ margin: "0 2px 8px" }}>{name}</h2>
                <ul role="list" className="ds-group">
                  {group.deals.map((d) => (
                    <SupplierRow key={d.supplier.id} deal={d} under={group.service} onOpen={() => setOpen({ show: "supplier", id: d.supplier.id })} />
                  ))}
                </ul>
              </section>
            );
          })
        ) : (
          <section className="ds-card" style={{ marginTop: 18 }}>
            <p className="ds-quiet" style={{ marginTop: 0 }}>{t.suppliersEmpty}</p>
            <button type="button" className="ds-btn" onClick={() => setOpen({ show: "new" })}>{t.addSupplier}</button>
          </section>
        )}
        <p style={{ margin: "18px 2px 0" }}>
          <Link href="/union/photographer" className="ds-link">{t.setNewSearch}</Link>
        </p>
      </div>

      {budget && actions && open?.show === "new" && (
        <SupplierForm
          suppliers={budget.suppliers}
          onClose={() => setOpen(null)}
          onSave={(draft) => setOpen({ show: "supplier", id: actions.saveSupplier(draft) })}
        />
      )}
      {budget && actions && deal && open?.show === "supplier" && (
        <SupplierSheet
          deal={deal}
          onClose={() => setOpen(null)}
          onEdit={() => setOpen({ show: "edit", id: deal.supplier.id })}
          onOffer={(offer) => setOpen({ show: "offer", id: deal.supplier.id, quote: offer.quote })}
          onAddOffer={budget.lines.length ? () => setOpen({ show: "offer", id: deal.supplier.id }) : undefined}
          onSign={() => {
            const undo = actions.sign(deal);
            // The sheet covers the page: close it, so the way back is in reach.
            setOpen(null);
            say(t.signedToast(deal.supplier.name), undo);
          }}
        />
      )}
      {budget && actions && deal && open?.show === "edit" && (
        <SupplierForm
          suppliers={budget.suppliers}
          supplier={deal.supplier}
          offers={deal.offers.length}
          signed={deal.chosen.length > deal.unsigned.length}
          onClose={back}
          onSave={(draft) => {
            actions.saveSupplier(draft, deal.supplier.id);
            back();
          }}
          onRemove={() => {
            actions.removeSupplier(deal.supplier.id);
            setOpen(null);
          }}
        />
      )}
      {budget && actions && deal && open?.show === "offer" && (
        <QuoteForm
          budget={budget}
          supplier={deal.supplier}
          quote={open.quote}
          onClose={back}
          onSave={(draft) => {
            actions.saveQuote(draft, open.quote);
            back();
          }}
          onRemove={
            open.quote &&
            (() => {
              actions.removeQuote(open.quote!.id);
              back();
            })
          }
        />
      )}
      <ToastArea toast={toast} hush={hush} />
    </main>
  );
}
