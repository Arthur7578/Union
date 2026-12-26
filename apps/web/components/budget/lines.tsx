"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  budgetForecast,
  budgetSupplies,
  budgetTotals,
  canCompare,
  groupLines,
  isPackage,
  LINE_GROUPINGS,
  lineOffers,
  lineStage,
  serviceOf,
  sortedMoments,
  type Budget,
  type BudgetLine,
  type BudgetStage,
  type LineGrouping,
  type Service,
} from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import { PaidLines } from "./payments";
import { SupplyLines } from "./supply";
import { ThemeEnvelope, TargetStatus } from "./themes";
import { StageStatus, useGroupName, useMoney, useMomentText, useWho } from "./ui";

export function categoriesOf(budget: Budget): string[] {
  return budget.categories.map((c) => c.name);
}

/** The suggested lines the budget does not have yet, by service or by name. */
export function useIdeas(budget: Budget): { name: string; service: Service }[] {
  const { ideas } = useLocale().t.budget;
  const services = new Set(budget.lines.map((l) => serviceOf(l.service)));
  const names = new Set(budget.lines.map((l) => l.name.trim().toLowerCase()));
  return ideas.filter((i) => !services.has(i.service) && !names.has(i.name.toLowerCase()));
}

/** What the wedding should cost, then what that is made of: signed, chosen,
 *  still to choose. The parts add up to the forecast, and as quotes get signed
 *  the bar fills until committed and forecast are the same amount. */
export function BudgetSummary({ budget, onTarget }: { budget: Budget; onTarget: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const { committedCents, committedDeliveryCents, chosenCents, homeCents, deliveryUnknown } = budgetTotals(budget);
  const { lowCents, highCents, settledCents: settled, open, planned, unpriced, leftLowCents, leftHighCents } = budgetForecast(budget);
  const { range } = useMoney();
  const count = (stage: BudgetStage) => budget.lines.filter((l) => lineStage(lineOffers(budget, l)) === stage).length;
  const waiting = open.length + planned.length;
  const known = waiting > 0 || highCents > 0 || count("home") > 0;
  const parts = [
    { key: "signed", tone: "attending", fill: "coming", label: t.committed, lines: count("signed"), amount: price(committedCents, locale), always: true },
    { key: "chosen", tone: "maybe", fill: "maybe", label: t.chosenToSign, lines: count("chosen"), amount: price(chosenCents, locale) },
    { key: "home", tone: "home", fill: "accent", label: t.homeChosen, lines: count("home"), amount: price(homeCents, locale) },
    { key: "open", tone: "pending", fill: "waiting", label: t.stillOpen, lines: waiting, amount: range(lowCents - settled, highCents - settled), always: highCents > settled },
  ].filter((part) => part.always || part.lines > 0);
  const bar = [
    ["coming", committedCents], ["maybe", chosenCents], ["accent", homeCents], ["waiting", lowCents - settled], ["track", highCents - lowCents],
  ] as const;

  return (
    <section aria-labelledby="budget-forecast" className="ds-card" style={{ margin: "4px 0 22px" }}>
      <h2 id="budget-forecast" className="ds-row-sub" style={{ margin: "0 0 2px", fontWeight: 500, fontSize: 14.5 }}>{t.forecast}</h2>
      {known ? <p className="ds-figure ds-num is-range">{range(lowCents, highCents)}</p> : <p className="ds-quiet" style={{ margin: 0 }}>{t.noPriceYet}</p>}
      {highCents > 0 && (
        <div className="ds-meter" aria-hidden style={{ marginTop: 14 }}>
          {bar.map(([fill, cents]) => cents > 0 && <span key={fill} style={{ flexGrow: cents, background: `var(--ds-${fill})` }} />)}
        </div>
      )}
      {known && (
        <dl className="ds-bill ds-num" style={{ borderTop: "none", paddingTop: 0, gap: 8 }}>
          {parts.map((part) => (
            <div key={part.key}>
              <dt className={`ds-status is-${part.tone}`} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="ds-dot" style={{ background: `var(--ds-${part.fill})` }} />
                <span>{part.label} {(part.lines > 0 || part.key === "signed") && <span className="ds-row-sub" style={{ display: "inline", fontWeight: 500 }}>{t.lines(part.lines)}</span>}</span>
              </dt>
              <dd className="ds-row-title">{part.amount}</dd>
            </div>
          ))}
        </dl>
      )}
      {committedDeliveryCents > 0 && <p className="ds-hint ds-num" style={{ marginInline: 0 }}>{t.withDelivery(price(committedDeliveryCents, locale))}</p>}
      {leftHighCents > 0 && <p className="ds-hint ds-num" style={{ marginInline: 0 }}>{t.forecastEnvelopes(range(leftLowCents, leftHighCents))}</p>}
      {waiting > 0 && <p className="ds-hint" style={{ marginInline: 0 }}>{t.forecastHow}</p>}
      {unpriced.length > 0 && <p className="ds-warn" style={{ margin: "8px 0 0" }}>{t.forecastMissing(unpriced.length)}</p>}
      {deliveryUnknown.length > 0 && <p className="ds-warn" style={{ margin: "8px 0 0" }}>{t.deliveryUnknown(deliveryUnknown.join(", "))}</p>}
      {(committedCents > 0 || budget.payments.length > 0) && (
        <div style={{ borderTop: "1px solid var(--ds-line)", marginTop: 14, paddingTop: 2 }}>
          <PaidLines budget={budget} />
          <Link href="/plan/budget/payments" className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 40 }}>{all.payments.seeAll}</Link>
        </div>
      )}
      <TargetStatus budget={budget} onEdit={onTarget} />
    </section>
  );
}

const FILTERS = ["all", "todo", "chosen", "signed"] as const;
type Filter = (typeof FILTERS)[number];
const filterOf = (stage: BudgetStage): Filter => (stage === "signed" ? stage : stage === "chosen" || stage === "home" ? "chosen" : "todo");

const GROUPING_KEY = "union.budgetGrouping";
/** The one the couple last picked; else by theme once they have some. */
function startGrouping(budget: Budget): LineGrouping {
  const usual = budget.categories.length ? "category" : "service";
  try {
    return LINE_GROUPINGS.find((g) => g === localStorage.getItem(GROUPING_KEY)) ?? usual;
  } catch {
    return usual;
  }
}

const VIEWS = ["costs", "supply"] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = "union.budgetView";
function startView(): View {
  try {
    return VIEWS.find((v) => v === localStorage.getItem(VIEW_KEY)) ?? "costs";
  } catch {
    return "costs";
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // No storage: the choice holds until the page is left.
  }
}

/** Every line, seen by what it costs or by what is left to do to have it,
 *  grouped as the couple likes; both choices are remembered on this device. */
export function BudgetLines({ budget, onSupply, ...costs }: {
  budget: Budget;
  onTheme: (name: string) => void; onThemes: () => void; onSort: () => void; onSupply: () => void;
}) {
  const all = useLocale().t;
  const t = all.budget;
  // Only mounted once the budget is there, so never on the server.
  const [by, setBy] = useState<LineGrouping>(() => startGrouping(budget));
  const [stored, setView] = useState<View>(startView);
  const follows = budgetSupplies(budget).length > 0;
  const view = follows ? stored : "costs";
  return (
    <>
      {follows && (
        <div className="ds-segments" role="group" aria-label={all.supply.view}>
          {VIEWS.map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); remember(VIEW_KEY, v); }}>{all.supply.views[v]}</button>
          ))}
        </div>
      )}
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="budget-group-by">{t.groupBy}</label>
        <select
          id="budget-group-by"
          value={by}
          onChange={(e) => {
            setBy(e.target.value as LineGrouping);
            remember(GROUPING_KEY, e.target.value);
          }}
        >
          {LINE_GROUPINGS.filter((g) => g !== "moment" || by === g || budget.moments.length > 0).map((g) => <option key={g} value={g}>{t.groupings[g]}</option>)}
        </select>
      </div>
      {view === "supply" ? <SupplyLines budget={budget} by={by} onUpdate={onSupply} /> : <CostLines budget={budget} by={by} {...costs} />}
    </>
  );
}

function CostLines({ budget, by, onTheme, onThemes, onSort }: {
  budget: Budget; by: LineGrouping;
  onTheme: (name: string) => void; onThemes: () => void; onSort: () => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const [filter, setFilter] = useState<Filter>("all");
  const nameOf = useGroupName(budget, by);
  const textOf = useMomentText();
  const moments = sortedMoments(budget);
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
    // A theme with no line yet still has its envelope.
    .filter((g) => g.shown.length || (filter === "all" && g.key !== null));

  const momentOf = (id: string) => textOf(moments.find((m) => m.id === id)!);
  /** By moment, a line used at several is under each: said, and not added up. */
  const elsewhere = (line: BudgetLine, here: string | null) =>
    by === "moment" ? moments.filter((m) => m.id !== here && line.moment_ids.includes(m.id)).map((m) => textOf(m).title) : [];

  // A package has one price for all its lines: said apart, never split.
  const subtotal = (all: BudgetLine[], key: string | null) => {
    const lines = all.filter((l) => !elsewhere(l, key).length);
    const own = lines.filter((l) => !(rows.get(l.id)!.chosen && isPackage(rows.get(l.id)!.chosen!.quote)));
    const signed = own.reduce((sum, l) => sum + (stageOf(l) === "signed" ? (rows.get(l.id)!.chosen?.cents ?? 0) : 0), 0);
    return [
      all.length > lines.length ? t.groupShared(all.length - lines.length) : "",
      signed ? t.groupCommitted(price(signed, locale)) : "",
      lines.length > own.length ? t.groupPackages(lines.length - own.length) : "",
      count(own, "chosen") ? t.groupChosen(count(own, "chosen")) : "",
      count(own, "todo") ? t.groupTodo(count(own, "todo")) : "",
    ].filter(Boolean).join(", ");
  };

  return (
    <>
      <div className="ds-chips is-quiet" role="group" aria-label={t.filterLabel}>
        {FILTERS.map((f) => (
          <button key={f} type="button" className="ds-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {t.filters[f]} <span className="ds-num">{count(budget.lines, f)}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0 20px" }}>
        {budget.lines.length > 1 && <button type="button" className="ds-link" onClick={onSort}>{t.sortLines}</button>}
        <button type="button" className="ds-link" onClick={onThemes}>{budget.categories.length ? t.manageThemes : t.addTheme}</button>
        {canCompare(budget) && <Link href="/vendors/compare" className="ds-link" style={{ display: "inline-flex", alignItems: "center" }}>{t.compare}</Link>}
      </div>
      {!shown.length && <p className="ds-quiet">{t.noneHere}</p>}
      {shown.map((group) => {
        const name = nameOf(group.key);
        return (
          <section key={group.key ?? ""} aria-label={name ?? t.sectionAll} style={{ marginTop: 20 }}>
            {name && (
              <div className="ds-offer-line" style={{ margin: "0 2px 8px", alignItems: "flex-start" }}>
                <div style={{ minWidth: 0 }}>
                  <h2 className="ds-h2" style={{ margin: 0, overflowWrap: "anywhere" }}>{name}</h2>
                  {by === "moment" && group.key && momentOf(group.key).place && <span className="ds-row-sub">{momentOf(group.key).place}</span>}
                  {by === "category" && group.key && <ThemeEnvelope budget={budget} name={group.key} />}
                  {group.lines.length > 0 && <span className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{subtotal(group.lines, group.key)}</span>}
                </div>
                {by === "category" && group.key && (
                  <button type="button" className="ds-link" style={{ flexShrink: 0 }} aria-label={t.editTheme(name)} onClick={() => onTheme(group.key!)}>{t.edit}</button>
                )}
              </div>
            )}
            {group.shown.length ? (
              <ul role="list" className="ds-group">
                {group.shown.map((line) => <LineRow key={line.id} line={line} {...rows.get(line.id)!} shared={elsewhere(line, group.key)} />)}
              </ul>
            ) : (
              <p className="ds-quiet" style={{ margin: "0 2px" }}>
                {budget.categories.some((c) => c.name === group.key && c.planned_amount !== null && !c.complete) ? t.themeEmpty : t.themeEmptyPlain}
              </p>
            )}
          </section>
        );
      })}
    </>
  );
}

function LineRow({ line, offers, stage, chosen, shared }: {
  line: BudgetLine; offers: ReturnType<typeof lineOffers>; stage: BudgetStage; chosen?: ReturnType<typeof lineOffers>[number];
  /** The other moments it is for, when that is how the lines are grouped. */
  shared: string[];
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const whoOf = useWho();
  const inPackage = chosen && isPackage(chosen.quote);
  const alone = offers.filter((o) => !isPackage(o.quote) && o.cents !== null);
  const facts = [
    line.quantity > 1 ? t.quantityOf(line.quantity) : "",
    inPackage
      ? t.inPackage(whoOf(chosen), chosen.lines.length, price(chosen.cents ?? 0, locale))
      : chosen
        ? [chosen.supplier || chosen.quote.made_by ? whoOf(chosen) : "", chosen.quote.home_made ? t.progress[chosen.quote.progress].toLowerCase() : ""].filter(Boolean).join(", ")
        : offers.length ? t.offers(offers.length) : "",
    !chosen && stage === "open" && !alone.length ? t.onlyPackages : "",
    stage === "unpriced" && line.planned_amount !== null ? t.planned(price(Math.round(line.planned_amount * 100), locale)) : "",
    shared.length ? t.sharedMoment(shared.join(", ")) : "",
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
