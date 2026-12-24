"use client";

import React, { useState } from "react";
import Link from "next/link";
import { budgetTotals, lineOffers, linesByCategory, lineStage, type Budget, type BudgetLine, type BudgetStage } from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import { StageStatus } from "./ui";

export function categoriesOf(budget: Budget): string[] {
  return linesByCategory(budget.lines).flatMap((g) => g.category ?? []);
}

/** What is committed; what is only chosen shows apart. */
export function BudgetSummary({ budget }: { budget: Budget }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const totals = budgetTotals(budget);
  return (
    <section aria-labelledby="budget-committed" style={{ margin: "4px 2px 22px" }}>
      <h2 id="budget-committed" className="ds-row-sub" style={{ margin: "0 0 2px", fontWeight: 500, fontSize: 14.5 }}>{t.committed}</h2>
      <p className="ds-figure ds-num">{price(totals.committedCents, locale)}</p>
      {totals.committedDeliveryCents > 0 && (
        <p className="ds-row-sub ds-num" style={{ margin: "4px 0 0" }}>{t.withDelivery(price(totals.committedDeliveryCents, locale))}</p>
      )}
      {totals.chosenCents > 0 && (
        <p className="ds-status is-maybe ds-num" style={{ margin: "8px 0 0", fontSize: 14.5 }}>{t.chosenToo(price(totals.chosenCents, locale))}</p>
      )}
      {totals.deliveryUnknown.length > 0 && (
        <p className="ds-warn" style={{ margin: "8px 0 0" }}>{t.deliveryUnknown(totals.deliveryUnknown.join(", "))}</p>
      )}
    </section>
  );
}

const FILTERS = ["all", "todo", "chosen", "signed"] as const;
type Filter = (typeof FILTERS)[number];
const filterOf = (stage: BudgetStage): Filter => (stage === "chosen" || stage === "signed" ? stage : "todo");

/** Every line under its category, with what it costs and where it stands. */
export function BudgetLines({ budget }: { budget: Budget }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const [filter, setFilter] = useState<Filter>("all");
  const rows = new Map(
    budget.lines.map((line) => {
      const offers = lineOffers(budget, line);
      return [line.id, { offers, stage: lineStage(line, offers), chosen: offers.find((o) => o.quote.id === line.chosen_quote_id) }];
    }),
  );
  const stageOf = (line: BudgetLine) => filterOf(rows.get(line.id)!.stage);
  const count = (lines: BudgetLine[], f: Filter) => lines.filter((l) => f === "all" || stageOf(l) === f).length;
  const groups = linesByCategory(budget.lines);
  const shown = groups
    .map((g) => ({ ...g, shown: g.lines.filter((l) => filter === "all" || stageOf(l) === filter) }))
    .filter((g) => g.shown.length);

  const subtotal = (lines: BudgetLine[]) => {
    const signed = lines.reduce((sum, l) => sum + (l.signed_at ? (rows.get(l.id)!.chosen?.cents ?? 0) : 0), 0);
    const parts = [
      signed ? t.groupCommitted(price(signed, locale)) : "",
      count(lines, "chosen") ? t.groupChosen(count(lines, "chosen")) : "",
      count(lines, "todo") ? t.groupTodo(count(lines, "todo")) : "",
    ].filter(Boolean);
    return parts.join(", ");
  };

  return (
    <>
      <div className="ds-chips" role="group" aria-label={t.filterLabel}>
        {FILTERS.map((f) => (
          <button key={f} type="button" className="ds-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {t.filters[f]} <span className="ds-num">{count(budget.lines, f)}</span>
          </button>
        ))}
      </div>
      {!shown.length && <p className="ds-quiet">{t.noneHere}</p>}
      {shown.map((group) => {
        const name = group.category ?? (groups.length > 1 ? t.noCategory : null);
        return (
          <section key={group.category ?? ""} aria-label={name ?? t.sectionAll} style={{ marginTop: 20 }}>
            {name && (
              <div style={{ margin: "0 2px 8px" }}>
                <h2 className="ds-h2" style={{ margin: 0 }}>{name}</h2>
                <span className="ds-row-sub ds-num">{subtotal(group.lines)}</span>
              </div>
            )}
            <ul role="list" className="ds-group">
              {group.shown.map((line) => {
                const { offers, stage, chosen } = rows.get(line.id)!;
                const cheapest = offers[0]?.cents ?? null;
                const facts = [
                  line.quantity > 1 ? t.quantityOf(line.quantity) : "",
                  chosen ? chosen.supplier.name : offers.length ? t.offers(offers.length) : "",
                ].filter(Boolean);
                return (
                  <li key={line.id}>
                    <Link href={`/plan/budget/${line.id}`} className="ds-row">
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{line.name}</span>
                        {facts.length > 0 && <span className="ds-row-sub ds-num">{facts.join(", ")}</span>}
                      </span>
                      <span className="ds-amount">
                        {(chosen || cheapest !== null) && (
                          <span className="ds-row-title ds-num">
                            {chosen ? (chosen.cents === null ? t.noPrice : price(chosen.cents, locale)) : offers.length > 1 ? t.from(price(cheapest!, locale)) : price(cheapest!, locale)}
                          </span>
                        )}
                        <StageStatus stage={stage} />
                      </span>
                      <span className="ds-chev"><ChevronRight size={18} /></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
