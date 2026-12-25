"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  compareScopes, compareVendors, isPackage, likeForLike, rivalChoices, scopeId,
  type Basket, type Budget, type BudgetLine, type BudgetOffer, type CompareCell, type CompareScope, type Comparison, type Contender, type Service, type Standing,
} from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { price } from "@/lib/format";
import { useLocale } from "@/lib/i18n/client";
import type { budgetActions } from "@/lib/useBudget";
import { OfferDetails } from "./deals";
import { StageStatus, ToastArea, useToast, useWho } from "./ui";

/** Side by side, more than three columns do not fit a phone. */
const SIDE_MAX = 3;
/** Totals shown at first; the others are a tap away. */
const TOTALS_MAX = 5;

const useContenderName = () => {
  const t = useLocale().t.compare;
  return ({ supplier }: Contender) => supplier?.name ?? t.home;
};

/** What a basket comes to; an unknown delivery shows in the amount itself. */
function useBasketPrice() {
  const { t, locale } = useLocale();
  return (basket: Basket) => (basket.deliveryUnknown.length ? t.budget.plusDelivery(price(basket.totalCents, locale)) : price(basket.totalCents, locale));
}

/** Vendors set against each other on some lines: everything with each, the
 *  cheapest way, then two or three side by side. */
export function CompareView({ budget, actions, on, picked, onGo }: {
  budget: Budget; actions: ReturnType<typeof budgetActions>;
  /** What the address says: the scope, and who is side by side. */
  on: string | null; picked: string[]; onGo: (on: string | null, picked: string[]) => void;
}) {
  const { t: all } = useLocale();
  const t = all.compare;
  const nameOf = useContenderName();
  const { toast, say, hush } = useToast();
  const whoOf = useWho();
  const [allTotals, setAllTotals] = useState(false);
  const [open, setOpen] = useState<{ contender: Contender; line: BudgetLine } | null>(null);
  const { scopes, start } = useMemo(() => compareScopes(budget), [budget]);
  const scope = scopes.find((s) => scopeId(s) === on) ?? start;
  const comparison = useMemo(() => compareVendors(budget, scope.lines), [budget, scope]);
  const { standings, settled } = comparison;
  const known = picked.filter((id) => standings.some((s) => s.contender.id === id)).slice(0, SIDE_MAX);
  const side = known.length ? known : standings.slice(0, 2).map((s) => s.contender.id);
  const several = standings.filter((s) => s.all.lines.length).length > 1;

  const scopeName = ({ by, key }: CompareScope) => (by === "all" ? t.scopeAll : by === "service" ? all.budget.services[key as Service] : key!);
  const options = (by: CompareScope["by"]) => scopes.filter((s) => s.by === by).map((s) => (
    <option key={scopeId(s)} value={scopeId(s)}>{t.scopeOption(scopeName(s), s.lines.length)}</option>
  ));

  if (!budget.quotes.length) {
    return (
      <section className="ds-narrow"><div className="ds-card">
        <p className="ds-quiet" style={{ margin: "0 0 14px" }}>{t.none}</p>
        <Link href="/plan/budget" className="ds-btn">{t.noneLink}</Link>
      </div></section>
    );
  }
  return (
    <>
      <div className="ds-narrow">
        <div className="ds-form-field">
          <label className="ds-label" htmlFor="compare-on">{t.scope}</label>
          <select id="compare-on" value={scopeId(scope)} onChange={(e) => onGo(e.target.value, [])}>
            {(["category", "service"] as const).map((by) => scopes.some((s) => s.by === by) && (
              <optgroup key={by} label={all.budget.groupings[by]}>{options(by)}</optgroup>
            ))}
            {options("all")}
          </select>
          {settled.length > 0 && <p className="ds-hint">{t.settled(settled.length)}</p>}
        </div>
        {!standings.length ? (
          <p className="ds-quiet">{comparison.lines.length ? t.none : t.allSettled}</p>
        ) : (
          <>
            {standings.length === 1 && <p className="ds-note"><span>{t.alone(nameOf(standings[0].contender))}</span></p>}
            <section aria-labelledby="compare-each">
              <h2 id="compare-each" className="ds-h2" style={{ margin: "22px 2px 8px" }}>{t.each}</h2>
              <ul role="list" className="ds-group">
                {standings.slice(0, allTotals ? undefined : TOTALS_MAX).map((s) => <StandingRow key={s.contender.id} standing={s} comparison={comparison} />)}
              </ul>
              {!allTotals && standings.length > TOTALS_MAX && (
                <button type="button" className="ds-link" onClick={() => setAllTotals(true)}>{t.others(standings.length - TOTALS_MAX)}</button>
              )}
              {standings.some((s) => !s.contender.supplier) && <p className="ds-hint">{t.homeHint}</p>}
              {comparison.leftOut.length > 0 && (
                <p className="ds-hint">{t.leftOut(comparison.leftOut.map((o) => `${whoOf(o)} (${o.lines.map((l) => l.name).join(", ")})`).join("; "))}</p>
              )}
            </section>
            {several && <CheapestMix comparison={comparison} />}
            {standings.length > 1 && (
              <SideBySide budget={budget} comparison={comparison} side={side} onPick={(ids) => onGo(scopeId(scope), ids)} />
            )}
          </>
        )}
      </div>
      {standings.length > 0 && <PriceTable comparison={comparison} side={side} onOpen={(contender, line) => setOpen({ contender, line })} />}
      {open && (
        <OfferSheet
          budget={budget} contender={open.contender} line={open.line}
          cell={comparison.cells[open.contender.id]?.[open.line.id]}
          onClose={() => setOpen(null)}
          onChoose={(offer) => {
            const undo = actions.choose(offer.quote.id);
            setOpen(null);
            say(all.budget.chosenToast(whoOf(offer)), undo);
          }}
          onUnchoose={(offer) => {
            actions.unchoose(offer.quote.id);
            setOpen(null);
          }}
        />
      )}
      <ToastArea toast={toast} hush={hush} />
    </>
  );
}

function StandingRow({ standing, comparison }: { standing: Standing; comparison: Comparison }) {
  const { t: all, locale } = useLocale();
  const t = all.compare;
  const nameOf = useContenderName();
  const total = useBasketPrice();
  const { contender, all: mine, best, contested, toAsk } = standing;
  const priced = mine.lines.length > 0;
  const facts = [
    t.covers(mine.lines.length, comparison.lines.length),
    mine.deliveryCents > 0 ? t.deliveryIn(price(mine.deliveryCents, locale)) : "",
    mine.deliveryCounted.length ? t.deliveryCounted : "",
    toAsk.length ? t.toAsk(toAsk.length) : "",
  ].filter(Boolean);
  const less = mine.totalCents - best.totalCents;
  return (
    <li className="ds-offer">
      <div className="ds-offer-line">
        <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>
          {contender.supplier ? <Link href={`/vendors/${contender.id}`} className="ds-link">{nameOf(contender)}</Link> : nameOf(contender)}
        </h3>
        <span className={priced ? "ds-row-title ds-num" : "ds-row-sub"}>{priced ? total(mine) : t.noPrice}</span>
      </div>
      <span className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{facts.join(", ")}</span>
      {mine.toConfirm > 0 && <span className="ds-warn" style={{ display: "block", margin: "1px 0 0", fontSize: 13 }}>{t.toConfirm(mine.toConfirm)}</span>}
      {priced && comparison.standings.length > 1 && (
        <span className={`ds-row-sub ds-num${contested && !less ? " is-lowest" : ""}`} style={{ whiteSpace: "normal" }}>
          {!contested ? t.onlyPrice : less ? t.sameLines(total(best), price(less, locale)) : mine.deliveryUnknown.length ? t.lowestSoFar : t.lowest}
        </span>
      )}
    </li>
  );
}

const names = (list: { name: string }[]) => list.map((x) => x.name).join(", ");

/** One offer per line, from whoever makes the whole cheapest once their
 *  deliveries are added. */
function CheapestMix({ comparison }: { comparison: Comparison }) {
  const { t: all, locale } = useLocale();
  const t = all.compare;
  const nameOf = useContenderName();
  const total = useBasketPrice();
  const { best, lowestPrices, lines, standings } = comparison;
  const parts = standings.flatMap(({ contender }) => {
    const offers = best.offers.filter((o) => (o.supplier?.id ?? null) === (contender.supplier?.id ?? null));
    return offers.length ? [{ contender, lines: offers.flatMap((o) => o.lines), cents: offers.reduce((sum, o) => sum + o.cents!, 0) }] : [];
  });
  const missing = lines.filter((l) => !best.lines.includes(l));
  const paid = best.offers.flatMap((o) => (o.supplier?.delivery_fee && !best.deliveryCounted.includes(o.supplier) ? [o.supplier.id] : []));
  return (
    <section aria-labelledby="compare-mix" className="ds-card" style={{ marginTop: 26 }}>
      <h2 id="compare-mix" className="ds-row-sub" style={{ margin: "0 0 2px", fontWeight: 500, fontSize: 14.5 }}>{t.mix}</h2>
      <p className="ds-figure ds-num is-range">{total(best)}</p>
      <p className="ds-row-sub" style={{ margin: "2px 0 0" }}>
        {t.covers(best.lines.length, lines.length)}{best.toConfirm > 0 && `, ${t.toConfirm(best.toConfirm)}`}
      </p>
      {parts.length === 1 && <p style={{ margin: "8px 0 0", fontSize: 14.5 }}>{t.mixAll(nameOf(parts[0].contender))}</p>}
      {(parts.length > 1 || best.deliveryCents > 0) && (
        <dl className="ds-bill ds-num">
          {parts.map((part) => (
            <div key={part.contender.id} style={{ alignItems: "flex-start" }}>
              <dt>
                {t.mixRow(nameOf(part.contender), part.lines.length)}
                <span className="ds-row-sub">{names(part.lines)}</span>
              </dt>
              <dd className="ds-row-title">{price(part.cents, locale)}</dd>
            </div>
          ))}
          {best.deliveryCents > 0 && (
            <div>
              <dt>{t.delivery(new Set(paid).size)}</dt>
              <dd className="ds-row-title">{price(best.deliveryCents, locale)}</dd>
            </div>
          )}
        </dl>
      )}
      {lowestPrices.totalCents > best.totalCents && (
        <p className="ds-hint ds-num" style={{ marginInline: 0 }}>{t.mixLowest(total(lowestPrices), price(lowestPrices.totalCents - best.totalCents, locale))}</p>
      )}
      {best.deliveryUnknown.length > 0 && <p className="ds-warn" style={{ margin: "8px 0 0" }}>{t.unknown(names(best.deliveryUnknown))}</p>}
      {missing.length > 0 && <p className="ds-hint" style={{ marginInline: 0 }}>{missing.length > 5 ? t.missingCount(missing.length) : t.missing(names(missing))}</p>}
    </section>
  );
}

function SideBySide({ budget, comparison, side, onPick }: { budget: Budget; comparison: Comparison; side: string[]; onPick: (ids: string[]) => void }) {
  const { t: all, locale } = useLocale();
  const t = all.compare;
  const nameOf = useContenderName();
  const total = useBasketPrice();
  const { lines, baskets } = likeForLike(budget, comparison, side);
  const lowest = Math.min(...baskets.map((b) => b.basket.totalCents));
  const unknown = baskets.flatMap((b) => b.basket.deliveryUnknown);
  return (
    <section aria-labelledby="compare-side" style={{ marginTop: 26 }}>
      <h2 id="compare-side" className="ds-h2" style={{ margin: "0 2px 8px" }}>{t.side}</h2>
      {comparison.standings.length > 2 && (
        <>
          <div className="ds-chips is-quiet is-wrap" role="group" aria-labelledby="compare-side">
            {comparison.standings.map(({ contender }) => {
              const on = side.includes(contender.id);
              return (
                <button
                  key={contender.id} type="button" className="ds-chip" aria-pressed={on}
                  // The last one stays: with none, the first two would come back.
                  disabled={on ? side.length === 1 : side.length >= SIDE_MAX}
                  onClick={() => onPick(on ? side.filter((id) => id !== contender.id) : [...side, contender.id])}
                >
                  {nameOf(contender)}
                </button>
              );
            })}
          </div>
          <p className="ds-hint" style={{ margin: "0 2px 12px" }}>{t.sideHint}</p>
        </>
      )}
      {baskets.length < 2 ? (
        <p className="ds-quiet" style={{ margin: "0 2px" }}>{t.pickMore}</p>
      ) : !lines.length ? (
        <p className="ds-quiet" style={{ margin: "0 2px" }}>{t.noCommon}</p>
      ) : (
        <div className="ds-card" style={{ paddingBlock: 14 }}>
          <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>{t.same(lines.length)}</h3>
          {lines.length < comparison.lines.length && <p className="ds-row-sub" style={{ margin: "2px 0 0" }}>{names(lines)}</p>}
          <dl className="ds-bill ds-num">
            {baskets.map(({ contender, basket }) => (
              <div key={contender.id} style={{ alignItems: "flex-start" }}>
                <dt>
                  {nameOf(contender)}
                  {basket.deliveryCents > 0 && <span className="ds-row-sub">{t.deliveryIn(price(basket.deliveryCents, locale))}</span>}
                  {basket.toConfirm > 0 && <span className="ds-row-sub">{t.toConfirm(basket.toConfirm)}</span>}
                </dt>
                <dd style={{ textAlign: "right" }}>
                  <span className="ds-row-title">{total(basket)}</span>
                  {basket.totalCents > lowest && <span className="ds-row-sub">{t.more(price(basket.totalCents - lowest, locale))}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {unknown.length > 0 && <p className="ds-warn" style={{ margin: "10px 0 0" }}>{t.unknown(names(unknown))}</p>}
        </div>
      )}
    </section>
  );
}

/** Lines down, vendors across. A phone shows the ones side by side, with the
 *  line's name above its prices; a wide screen shows everyone. The roles are
 *  written out because the phone's layout drops the table's own. */
function PriceTable({ comparison, side, onOpen }: { comparison: Comparison; side: string[]; onOpen: (contender: Contender, line: BudgetLine) => void }) {
  const { t: all, locale } = useLocale();
  const t = all.compare;
  const nameOf = useContenderName();
  const { standings, cells, lines } = comparison;
  const away = (c: Contender) => (side.includes(c.id) ? "" : "is-away");
  return (
    <div className={`ds-compare${["", " is-single", " is-pair"][side.length] ?? ""}`}>
      <table role="table" aria-label={t.tableLabel}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col" className="ds-compare-line">{t.line}</th>
            {standings.map(({ contender }) => <th key={contender.id} role="columnheader" scope="col" className={away(contender)}>{nameOf(contender)}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {lines.map((line) => {
            const priced = standings.flatMap(({ contender }) => {
              const { cents } = cells[contender.id][line.id];
              return cents === null ? [] : [{ contender, cents }];
            });
            const lowest = priced.length > 1 ? Math.min(...priced.map((p) => p.cents)) : null;
            const at = priced.filter((p) => p.cents === lowest);
            return (
              <tr key={line.id} role="row">
                <th role="rowheader" scope="row" className="ds-compare-line">
                  <Link href={`/plan/budget/${line.id}`} className="ds-link">{line.name}</Link>
                  {line.quantity > 1 && <span className="ds-row-sub ds-num">{all.budget.quantityOf(line.quantity)}</span>}
                  {lowest !== null && !at.some((p) => side.includes(p.contender.id)) && (
                    <span className="ds-row-sub ds-num ds-compare-elsewhere">{t.lowestAt(price(lowest, locale), nameOf(at[0].contender))}</span>
                  )}
                </th>
                {standings.map(({ contender }) => (
                  <td key={contender.id} role="cell" className={away(contender)}>
                    <Cell cell={cells[contender.id][line.id]} line={line} lowest={lowest} label={t.open(nameOf(contender), line.name)} onOpen={() => onOpen(contender, line)} />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Cell({ cell, line, lowest, label, onOpen }: { cell: CompareCell; line: BudgetLine; lowest: number | null; label: string; onOpen: () => void }) {
  const { t: all, locale } = useLocale();
  const t = all.compare;
  const offers = [...cell.alone, ...cell.packages];
  if (!offers.length) return <span className="ds-row-sub">{t.noOffer}</span>;
  const chosen = offers.find((o) => o.quote.chosen_at);
  // Someone who only sells it in a package: its price is for the whole of it.
  const pack = cell.alone.length ? undefined : (cell.packages.find((o) => o.cents !== null) ?? cell.packages[0]);
  const main = pack ? t.package : cell.cents === null ? t.ask : price(cell.cents, locale);
  const facts = pack
    ? [pack.cents === null ? t.ask : t.packageAt(price(pack.cents, locale), pack.lines.length)]
    : cell.cents !== null && line.quantity > 1
      ? [t.perPiece(price(Math.round(cell.cents / line.quantity), locale), cell.cents % line.quantity === 0)]
      : [];
  if (offers.length > 1) facts.push(t.otherOffers(offers.length - 1));
  const confirm = (pack ?? cell.alone[0]).quote.to_confirm && (pack ?? cell.alone[0]).cents !== null;
  return (
    <button type="button" className="ds-compare-cell" onClick={onOpen}>
      <span className="ds-sr">{label}. </span>
      <span className={cell.cents !== null ? "ds-row-title ds-num" : "ds-row-sub"}>{main}</span>
      {lowest !== null && cell.cents === lowest && <span className="ds-row-sub is-lowest">{t.cheapest}</span>}
      {facts.map((fact) => <span key={fact} className="ds-row-sub ds-num">{fact}</span>)}
      {confirm && <span className="ds-warn" style={{ margin: 0, fontSize: 13 }}>{all.budget.toConfirm}</span>}
      {chosen && <StageStatus stage={chosen.quote.home_made ? "home" : "chosen"} />}
    </button>
  );
}

/** What one contender offers for a line, to choose from there. */
function OfferSheet({ budget, contender, line, cell, onClose, onChoose, onUnchoose }: {
  budget: Budget; contender: Contender; line: BudgetLine; cell?: CompareCell;
  onClose: () => void; onChoose: (offer: BudgetOffer) => void; onUnchoose: (offer: BudgetOffer) => void;
}) {
  const { t: all, locale } = useLocale();
  const t = all.budget;
  const nameOf = useContenderName();
  const whoOf = useWho();
  const offers = [...(cell?.alone ?? []), ...(cell?.packages ?? [])];
  const label = (list: BudgetOffer[]) => list.map((o) => `${whoOf(o)} (${names(o.lines)})`).join(", ");
  return (
    <DsSheet title={`${nameOf(contender)}, ${line.name}`} closeLabel={t.close} onClose={onClose}>
      <ul role="list" className="ds-group">
        {offers.map((offer) => {
          const { quote, supplier, cents } = offer;
          const rivals = quote.chosen_at ? [] : rivalChoices(budget, quote);
          const blocking = rivals.filter((o) => o.quote.signed_at);
          const pack = isPackage(quote);
          const who = quote.name ? `${whoOf(offer)}, ${quote.name}` : whoOf(offer);
          return (
            <li key={quote.id} className="ds-offer">
              <div className="ds-offer-line">
                <h3 className="ds-row-title" style={{ margin: 0, whiteSpace: "normal" }}>{quote.name ?? whoOf(offer)}</h3>
                <span className="ds-row-title ds-num">{cents !== null ? price(cents, locale) : supplier ? t.toAsk : t.homeToEstimate}</span>
              </div>
              {pack && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.packageOf(names(offer.lines))}</span>}
              <OfferDetails offer={offer} />
              {quote.chosen_at && <StageStatus stage={quote.home_made ? "home" : "chosen"} />}
              {cents !== null && blocking.length > 0 && <span className="ds-warn" style={{ display: "block" }}>{t.blockedBy(label(blocking))}</span>}
              {cents !== null && !blocking.length && rivals.length > 0 && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.replaces(label(rivals))}</span>}
              <div className="ds-offer-line is-actions">
                <span>{supplier && <Link href={`/vendors/${supplier.id}/conversation?offer=${quote.id}`} className="ds-link" aria-label={t.chatWith(who)}>{t.chat}</Link>}</span>
                {quote.chosen_at ? (
                  <button type="button" className="ds-btn is-ghost is-small" onClick={() => onUnchoose(offer)}>{t.unchoose}</button>
                ) : cents !== null && !blocking.length && (
                  <button type="button" className={`ds-btn is-small${offers.length > 1 ? " is-ghost" : ""}`} onClick={() => onChoose(offer)} aria-label={t.chooseWho(who)}>{t.choose}</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Link href={`/plan/budget/${line.id}`} className="ds-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, marginInline: 2 }}>{all.compare.seeLine}</Link>
    </DsSheet>
  );
}
