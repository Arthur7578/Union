"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supplierDeals } from "@union/shared";
import { BudgetAlerts, BudgetLoading } from "@/components/budget/ui";
import { VendorDetail } from "@/components/budget/VendorDetail";
import { ChevronLeft } from "@/components/icons";
import { useT } from "@/lib/i18n/client";
import { useBudget } from "@/lib/useBudget";
import { useWedding } from "@/lib/wedding";

/** Budget › Vendors › one vendor. Their sample conversation is one level down. */
export default function VendorPage() {
  const { id } = useParams<{ id: string }>();
  const { wedding } = useWedding();
  const t = useT().vendorPage;
  const hook = useBudget(wedding?.id);
  if (!wedding) return null;
  const { budget, actions } = hook;
  const deal = budget ? supplierDeals(budget).find((d) => d.supplier.id === id) : undefined;
  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <Link href="/vendors" className="ds-back" aria-label={t.back} style={{ marginBottom: 14 }}>
          <ChevronLeft size={20} />
        </Link>
        <BudgetAlerts budget={hook} />
        {!budget ? (
          !hook.loadFailed && <BudgetLoading />
        ) : deal && actions ? (
          <VendorDetail key={deal.supplier.id} hook={{ ...hook, actions }} budget={budget} deal={deal} />
        ) : (
          <p className="ds-quiet">
            {t.gone} <Link href="/vendors" className="ds-link">{t.back}</Link>
          </p>
        )}
      </div>
    </main>
  );
}
