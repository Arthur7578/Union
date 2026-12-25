"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  budgetSupplies, canBecome, groupLines, isHandledBy, isPackage, knownName, lineSupply, SOURCINGS, SUPPLY_STATUSES, SUPPLY_STEPS, uniqueNames,
  type Budget, type BudgetOffer, type LineGrouping, type Sourcing, type Supply, type SupplyStatus, type SupplyStep,
} from "@union/shared";
import { ChevronRight } from "@/components/icons";
import { NameField } from "@/components/tasks/NameField";
import { useOwnerNames } from "@/components/tasks/TaskSheet";
import { useT } from "@/lib/i18n/client";
import { FormSheet, Tick } from "./forms";
import { useGroupName, useWho } from "./ui";

const STEP_CLASS: Record<SupplyStep, string> = { find: "is-pending", make: "is-home", order: "is-maybe", receive: "is-maybe", here: "is-attending" };

/** Names already in use around the wedding: the tasks', the payers', and those
 *  who handle or make something. */
export function useHandlerNames(budget: Budget): string[] {
  return uniqueNames([
    ...useOwnerNames(null), ...budget.lines.map((l) => l.handled_by), ...budget.quotes.map((q) => q.made_by), ...budget.payments.map((p) => p.payer_name),
  ]);
}

/** Where it stands in words: the couple's own status when there is one. */
function useSupplyText(): (supply: Supply) => string {
  const all = useT();
  return ({ step, status }) => (status && status !== "ordered" ? all.supply.status[status] : step === "here" ? all.budget.progress.ready : all.supply.steps[step]);
}

/** Rent, buy, or not said. */
export function SourcingField({ value, onChange }: { value: Sourcing | null; onChange: (value: Sourcing | null) => void }) {
  const t = useT().supply.form;
  return (
    <div className="ds-form-field">
      <p className="ds-label">{t.sourcing}</p>
      <div className="ds-segments" role="group" aria-label={t.sourcing} style={{ margin: 0 }}>
        {[null, ...SOURCINGS].map((s) => (
          <button key={s ?? ""} type="button" aria-pressed={value === s} onClick={() => onChange(s)}>{s ? t[s] : t.sourcingNone}</button>
        ))}
      </div>
    </div>
  );
}

/** Ordered, received, returned: for a line within the offer chosen for it. */
export function SupplyStatusCard({ supply, onChange }: { supply: Supply; onChange: (status: SupplyStatus) => void }) {
  const t = useT().supply;
  const { status } = supply;
  if (!status) return null;
  return (
    <section aria-labelledby="line-supply" style={{ marginTop: 22 }}>
      <h2 id="line-supply" className="ds-h2" style={{ margin: "0 2px 8px" }}>{t.title}</h2>
      <div className="ds-segments is-tight" role="group" aria-label={t.title} style={{ margin: 0 }}>
        {SUPPLY_STATUSES.filter((s) => s === status || s !== "returned" || canBecome(supply, s)).map((s) => (
          <button key={s} type="button" aria-pressed={s === status} onClick={() => s !== status && onChange(s)}>{t.status[s]}</button>
        ))}
      </div>
      <p className="ds-hint">{t.hint}{isPackage(supply.chosen!.quote) && ` ${t.hintPackage}`}</p>
    </section>
  );
}

/** What has arrived of a chosen offer, line by line when they differ. */
export function OfferSupply({ budget, offer }: { budget: Budget; offer: BudgetOffer }) {
  const t = useT().supply;
  const lines = offer.quote.chosen_at ? offer.lines.flatMap((l) => lineSupply(budget, l) ?? []).filter((s) => s.status !== null) : [];
  if (!lines.length) return null;
  const same = lines.length === offer.lines.length && lines.every((s) => s.status === lines[0].status);
  return (
    <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>
      {same ? t.status[lines[0].status!] : lines.map((s) => t.lineStatus(s.line.name, t.status[s.status!].toLowerCase())).join(", ")}
    </span>
  );
}

/** The budget's lines again, by what is left to do to have them: same
 *  groupings, no amounts. Services with nothing to receive are left out. */
export function SupplyLines({ budget, by, onUpdate }: { budget: Budget; by: LineGrouping; onUpdate: () => void }) {
  const all = useT();
  const t = all.supply;
  const nameOf = useGroupName(budget, by);
  const [step, setStep] = useState<SupplyStep | null>(null);
  const [picked, setPicked] = useState<{ name: string | null } | null>(null);
  const supplies = budgetSupplies(budget);
  const owners = uniqueNames(supplies.map((s) => s.owner));
  // The last line of someone may be given to another: then everyone again.
  const who = picked && supplies.some((s) => isHandledBy(s, picked.name)) ? picked : null;
  const theirs = supplies.filter((s) => !who || isHandledBy(s, who.name));
  const shown = new Map(theirs.filter((s) => !step || s.step === step).map((s) => [s.line.id, s]));
  const groups = by === "stage"
    ? SUPPLY_STEPS.map((key) => ({ key, name: t.steps[key], rows: [...shown.values()].filter((s) => s.step === key) }))
    : groupLines(budget, by).map(({ key, lines }) => ({ key, name: nameOf(key), rows: lines.flatMap((l) => shown.get(l.id) ?? []) }));
  const leftOut = budget.lines.length - supplies.length;
  const chip = (key: string, label: string, on: boolean, pick: () => void, count?: number) => (
    <button key={key} type="button" className="ds-chip" aria-pressed={on} onClick={pick}>
      {label}{count !== undefined && <> <span className="ds-num">{count}</span></>}
    </button>
  );
  return (
    <>
      <div className="ds-chips is-quiet" role="group" aria-label={all.budget.filterLabel} style={{ marginBottom: owners.length ? 6 : undefined }}>
        {chip("all", all.budget.filters.all, step === null, () => setStep(null), theirs.length)}
        {SUPPLY_STEPS.filter((s) => s === step || theirs.some((o) => o.step === s)).map((s) => chip(s, t.steps[s], step === s, () => setStep(s), theirs.filter((o) => o.step === s).length))}
      </div>
      {owners.length > 0 && (
        <div className="ds-chips is-quiet" role="group" aria-label={t.who}>
          {chip("everyone", all.tasks.everyone, !who, () => setPicked(null))}
          {owners.map((name) => chip(`=${name}`, name, who?.name === name, () => setPicked({ name })))}
          {supplies.some((s) => s.owner === null) && chip("nobody", all.tasks.nobody, who?.name === null, () => setPicked({ name: null }))}
        </div>
      )}
      <button type="button" className="ds-link" onClick={onUpdate}>{t.update}</button>
      {!shown.size && <p className="ds-quiet">{t.noneHere}</p>}
      {groups.filter((g) => g.rows.length).map(({ key, name, rows }) => (
        <section key={key ?? ""} aria-label={name ?? all.budget.sectionAll} style={{ marginTop: 20 }}>
          {name && <h2 className="ds-h2" style={{ margin: "0 2px 8px", overflowWrap: "anywhere" }}>{name}</h2>}
          <ul role="list" className="ds-group">
            {rows.map((supply) => <SupplyRow key={supply.line.id} supply={supply} />)}
          </ul>
        </section>
      ))}
      {leftOut > 0 && <p className="ds-hint" style={{ marginTop: 14 }}>{t.leftOut(leftOut)}</p>}
    </>
  );
}

function SupplyRow({ supply }: { supply: Supply }) {
  const all = useT();
  const t = all.supply;
  const whoOf = useWho();
  const textOf = useSupplyText();
  const { line, offers, chosen, step, owner } = supply;
  const made = chosen?.quote.home_made ? chosen.quote.made_by : null;
  const facts = [
    line.quantity > 1 ? all.budget.quantityOf(line.quantity) : "",
    chosen ? whoOf(chosen) : offers.length ? all.budget.offers(offers.length) : "",
    chosen?.quote.sourcing ? t.sourcing[chosen.quote.sourcing].toLowerCase() : "",
    chosen?.quote.home_made && chosen.quote.progress === "doing" ? all.budget.progress.doing.toLowerCase() : "",
  ].filter(Boolean);
  return (
    <li>
      <Link href={`/plan/budget/${line.id}`} className="ds-row">
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{line.name}</span>
          {facts.length > 0 && <span className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>{facts.join(", ")}</span>}
          {owner && !made && <span className="ds-row-sub" style={{ whiteSpace: "normal" }}>{t.handledBy(owner)}</span>}
        </span>
        <span className="ds-amount">
          <span className={`ds-status ds-step ${STEP_CLASS[step]}`}><span className="ds-dot" aria-hidden />{textOf(supply)}</span>
        </span>
        <span className="ds-chev"><ChevronRight size={18} /></span>
      </Link>
    </li>
  );
}

const KEEP = "keep";

/** Several lines at once, by vendor: what a delivery brought, or who handles
 *  them. From a vendor's page, only what is theirs has arrived or not. */
export function SupplyForm({ budget, vendor, onSave, onClose }: {
  budget: Budget; vendor?: string; onSave: (lineIds: string[], status: SupplyStatus | null, name: string | null) => void; onClose: () => void;
}) {
  const all = useT();
  const t = all.supply.form;
  const names = useHandlerNames(budget);
  const nameOf = useGroupName(budget, "supplier");
  const textOf = useSupplyText();
  const [mark, setMark] = useState<SupplyStatus | typeof KEEP>(vendor ? "received" : KEEP);
  const [who, setWho] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const supplies = new Map(
    budgetSupplies(budget).filter((s) => (!vendor || s.chosen?.supplier?.id === vendor) && (mark === KEEP || canBecome(s, mark))).map((s) => [s.line.id, s]),
  );
  const groups = groupLines(budget, "supplier")
    .map(({ key, lines }) => ({ key, name: nameOf(key) ?? all.budget.notChosen, rows: lines.flatMap((l) => supplies.get(l.id) ?? []) }))
    .filter((g) => g.rows.length);
  const ids = picked.filter((id) => supplies.has(id));
  const toggle = (some: string[], on: boolean) => setPicked(on ? [...new Set([...picked, ...some])] : picked.filter((id) => !some.includes(id)));

  const submit = () => {
    const name = knownName(who, names);
    if (mark === KEEP && !name) return setError(t.needChange);
    if (!ids.length) return setError(all.budget.form.needLines);
    onSave(ids, mark === KEEP ? null : mark, name);
  };

  return (
    <FormSheet title={t.title} submit={t.save(ids.length)} error={error} onSubmit={submit} onClose={onClose}>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="supply-mark">{t.mark}</label>
        <select id="supply-mark" value={mark} aria-describedby={mark === "returned" ? "supply-mark-hint" : undefined} onChange={(e) => setMark(e.target.value as SupplyStatus | typeof KEEP)}>
          {!vendor && <option value={KEEP}>{t.keep}</option>}
          {SUPPLY_STATUSES.map((s) => <option key={s} value={s}>{all.supply.status[s]}</option>)}
        </select>
        {mark === "returned" && <p className="ds-hint" id="supply-mark-hint">{t.returnedHint}</p>}
      </div>
      {!vendor && <NameField id="supply-who" label={t.assign} value={who} onChange={setWho} names={names} />}
      <p className="ds-label">{t.lines}</p>
      {!groups.length && <p className="ds-quiet" style={{ margin: "0 2px" }}>{t.none}</p>}
      {groups.map(({ key, name, rows }) => {
        const group = rows.map((s) => s.line.id);
        return (
          <section key={key ?? ""} aria-label={name} style={{ marginBottom: 14 }}>
            <p className="ds-row-sub" style={{ margin: "0 2px 6px" }}>{name}</p>
            <ul role="list" className="ds-group">
              {rows.length > 1 && <Tick label={t.all(name)} checked={group.every((id) => ids.includes(id))} onChange={(on) => toggle(group, on)} />}
              {rows.map((s) => (
                <Tick
                  key={s.line.id} label={s.line.name} sub={[textOf(s), s.owner && all.supply.handledBy(s.owner)].filter(Boolean).join(", ")}
                  checked={ids.includes(s.line.id)} onChange={(on) => toggle([s.line.id], on)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </FormSheet>
  );
}

/** Whether a vendor has anything to follow among what was chosen from them. */
export const hasSupply = (budget: Budget, vendor: string) => budgetSupplies(budget).some((s) => s.chosen?.supplier?.id === vendor);
