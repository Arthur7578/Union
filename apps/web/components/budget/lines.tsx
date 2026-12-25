"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  budgetForecast,
  budgetTotals,
  groupLines,
  isPackage,
  LINE_GROUPINGS,
  lineOffers,
  lineStage,
  serviceOf,
  type Budget,
  type BudgetLine,
  type BudgetStage,
  type LineGrouping,
  type Service,
} from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import { StageStatus } from "./ui";

export function categoriesOf(budget: Budget): string[] {
  return groupLines(budget, "category").flatMap((g) => g.key ?? []);
}

/** The suggested lines the budget does not have yet, by service or by name. */
export function useIdeas(budget: Budget): { name: string; service: Service }[] {
  const { ideas } = useLocale().t.budget;
  const services = new Set(budget.lines.map((l) => serviceOf(l.service)));
  const names = new Set(budget.lines.map((l) => l.name.trim().toLowerCase()));
  return ideas.filter((i) => !services.has(i.service) && !names.has(i.name.toLowerCase()));
}

/** What is committed, what is only chosen, and what it could all come to. */
export function BudgetSummary({ budget }: { budget: Budget }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const totals = budgetTotals(budget);
  const forecast = budgetForecast(budget);
  const [low, high] = [price(forecast.lowCents, locale), price(forecast.highCents, locale)];
  const known = forecast.open.length > 0 || totals.chosenCents > 0;
  return (
    <>
      <section aria-labelledby="budget-committed" style={{ margin: "4px 2px 18px" }}>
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
      {(known || forecast.unpriced.length > 0) && (
        <section aria-labelledby="budget-forecast" className="ds-card" style={{ marginBottom: 22 }}>
          <h2 id="budget-forecast" className="ds-row-sub" style={{ margin: 0, fontWeight: 500, fontSize: 14.5 }}>{t.forecast}</h2>
          {known && (
            <>
              <p className="ds-h2 ds-num" style={{ margin: "2px 0 0" }}>{low === high ? low : t.between(low, high)}</p>
              {forecast.open.length > 0 && <p className="ds-hint" style={{ marginInline: 0 }}>{t.forecastHow}</p>}
            </>
          )}
          {forecast.unpriced.length > 0 && <p className="ds-warn" style={{ margin: "8px 0 0" }}>{t.forecastMissing(forecast.unpriced.length)}</p>}
        </section>
      )}
    </>
  );
}

const FILTERS = ["all", "todo", "chosen", "signed"] as const;
type Filter = (typeof FILTERS)[number];
const filterOf = (stage: BudgetStage): Filter => (stage === "chosen" || stage === "signed" ? stage : "todo");

const GROUPING_KEY = "union.budgetGrouping";
function storedGrouping(): LineGrouping {
  try {
    return LINE_GROUPINGS.find((g) => g === localStorage.getItem(GROUPING_KEY)) ?? "service";
  } catch {
    return "service";
  }
}

/** Every line with what it costs and where it stands, grouped as the couple
 *  likes; the choice is remembered on this device. */
export function BudgetLines({ budget }: { budget: Budget }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const [filter, setFilter] = useState<Filter>("all");
  // Only mounted once the budget is there, so never on the server.
  const [by, setBy] = useState<LineGrouping>(storedGrouping);
  const rows = new Map(
    budget.lines.map((line) => {
      const offers = lineOffers(budget, line);
      return [line.id, { offers, stage: lineStage(offers), chosen: offers.find((o) => o.quote.chosen_at) }];
    }),
  );
  const stageOf = (line: BudgetLine) => filterOf(rows.get(line.id)!.stage);
  const count = (lines: BudgetLine[], f: Filter) => lines.filter((l) => f === "all" || stageOf(l) === f).length;
  const groups = groupLines(budget, by);
  const shown = groups
    .map((g) => ({ ...g, shown: g.lines.filter((l) => filter === "all" || stageOf(l) === filter) }))
    .filter((g) => g.shown.length);

  const nameOf = (key: string | null) => {
    if (key === null) return by === "supplier" ? t.notChosen : groups.length > 1 ? t.noCategory : null;
    if (by === "service") return t.services[key as Service];
    if (by === "stage") return t.stage[key as BudgetStage];
    return by === "supplier" ? (budget.suppliers.find((s) => s.id === key)?.name ?? "") : key;
  };

  // A package has one price for all its lines: said apart, never split.
  const subtotal = (lines: BudgetLine[]) => {
    const own = lines.filter((l) => !(rows.get(l.id)!.chosen && isPackage(rows.get(l.id)!.chosen!.quote)));
    const signed = own.reduce((sum, l) => sum + (stageOf(l) === "signed" ? (rows.get(l.id)!.chosen?.cents ?? 0) : 0), 0);
    return [
      signed ? t.groupCommitted(price(signed, locale)) : "",
      lines.length > own.length ? t.groupPackages(lines.length - own.length) : "",
      count(own, "chosen") ? t.groupChosen(count(own, "chosen")) : "",
      count(own, "todo") ? t.groupTodo(count(own, "todo")) : "",
    ].filter(Boolean).join(", ");
  };

  return (
    <>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="budget-group-by">{t.groupBy}</label>
        <select
          id="budget-group-by"
          value={by}
          onChange={(e) => {
            const next = e.target.value as LineGrouping;
            setBy(next);
            try {
              localStorage.setItem(GROUPING_KEY, next);
            } catch {
              // No storage: the grouping holds until the page is left.
            }
          }}
        >
          {LINE_GROUPINGS.map((g) => <option key={g} value={g}>{t.groupings[g]}</option>)}
        </select>
      </div>
      <div className="ds-chips" role="group" aria-label={t.filterLabel}>
        {FILTERS.map((f) => (
          <button key={f} type="button" className="ds-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {t.filters[f]} <span className="ds-num">{count(budget.lines, f)}</span>
          </button>
        ))}
      </div>
      {!shown.length && <p className="ds-quiet">{t.noneHere}</p>}
      {shown.map((group) => {
        const name = nameOf(group.key);
        return (
          <section key={group.key ?? ""} aria-label={name ?? t.sectionAll} style={{ marginTop: 20 }}>
            {name && (
              <div style={{ margin: "0 2px 8px" }}>
                <h2 className="ds-h2" style={{ margin: 0 }}>{name}</h2>
                <span className="ds-row-sub ds-num">{subtotal(group.lines)}</span>
              </div>
            )}
            <ul role="list" className="ds-group">
              {group.shown.map((line) => <LineRow key={line.id} line={line} {...rows.get(line.id)!} />)}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function LineRow({ line, offers, stage, chosen }: {
  line: BudgetLine; offers: ReturnType<typeof lineOffers>; stage: BudgetStage; chosen?: ReturnType<typeof lineOffers>[number];
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const inPackage = chosen && isPackage(chosen.quote);
  const alone = offers.filter((o) => !isPackage(o.quote) && o.cents !== null);
  const facts = [
    line.quantity > 1 ? t.quantityOf(line.quantity) : "",
    inPackage
      ? t.inPackage(chosen.supplier.name, chosen.lines.length, price(chosen.cents ?? 0, locale))
      : chosen
        ? chosen.supplier.name
        : offers.length ? t.offers(offers.length) : "",
    !chosen && stage === "open" && !alone.length ? t.onlyPackages : "",
  ].filter(Boolean);
  const cost = chosen ? (inPackage ? null : chosen.cents) : (alone[0]?.cents ?? null);
  return (
    <li>
      <Link href={`/plan/budget/${line.id}`} className="ds-row">
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{line.name}</span>
          {facts.length > 0 && <span className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{facts.join(", ")}</span>}
        </span>
        <span className="ds-amount">
          {cost !== null && (
            <span className="ds-row-title ds-num">{!chosen && offers.length > 1 ? t.from(price(cost, locale)) : price(cost, locale)}</span>
          )}
          <StageStatus stage={stage} />
        </span>
        <span className="ds-chev"><ChevronRight size={18} /></span>
      </Link>
    </li>
  );
}
