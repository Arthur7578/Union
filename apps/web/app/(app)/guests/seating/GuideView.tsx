"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { applyLots, createTable, fitLots, lotPool, startedTables } from "@union/shared";
import { seatingHref, useSeating } from "./context";
import { GroupsStep, ungrouped } from "./GuideGroups";
import { HeadStep } from "./GuideHead";
import { FitStep, LotsStep, useLots } from "./GuideLots";
import { newTableName } from "./TableForm";
import { Wishes } from "./WishesView";
import { Head } from "./ui";

/**
 * Five steps from a guest list to a plan: people first, tables after. Every
 * step can be skipped, left and resumed; nothing moves before the last button.
 */
export function GuideView({ step }: { step: number }) {
  const { t, s, plan, people, change } = useSeating();
  const router = useRouter();
  const { lots, key } = useLots();
  const g = t.guide;
  const waiting = lotPool(plan, people, s.released).length;
  const done = step > 2 && waiting === 0;

  const next = () => {
    if (done) return router.push(seatingHref.tables);
    // The fourth step's groups get their tables on the way to the fifth.
    if (step === 3) change((x) => ({ lots: fitLots(lots, x.plan, x.released), lotsKey: key }));
    if (step < 4) return router.push(seatingHref.guide(step + 1));
    change(
      (x) => ({
        plan: applyLots(lots, x.plan, people, x.released, (tables, shape, capacity) =>
          createTable({ tables: [...tables], elements: x.plan.elements }, { id: crypto.randomUUID(), name: newTableName(tables, t), shape, capacity })),
        lots: null, lotsKey: "", released: [],
      }),
      g.created(waiting),
    );
    router.push(seatingHref.tables);
  };

  return (
    <div className="ds-narrow">
      <Head
        title={g.steps[step]}
        sub={g.stepOf(step + 1)}
        back={step ? seatingHref.guide(step - 1) : seatingHref.tables}
        right={<Link href={seatingHref.tables} className="ds-link" style={{ padding: "12px 0" }}>{g.later}</Link>}
      />
      <div className="ds-steps" aria-hidden>
        {g.steps.map((name, i) => <i key={name} className={i <= step ? "is-done" : undefined} />)}
      </div>
      {done ? (
        <>
          <p className="ds-lead">{g.allSeated}</p>
          {startedTables(plan).length > 0 && (
            <>
              <button type="button" className="ds-btn is-ghost" style={{ width: "100%" }} onClick={() => change((x) => ({ released: startedTables(x.plan).map((y) => y.id) }))}>
                {g.recompose}
              </button>
              <p className="ds-hint">{g.recomposeSub}</p>
            </>
          )}
        </>
      ) : step === 0 ? <GroupsStep />
        : step === 1 ? <HeadStep />
        : step === 2 ? <><p className="ds-lead">{g.wishesLead}</p><Wishes /></>
        : step === 3 ? <LotsStep />
        : <FitStep />}
      <div className="ds-dock">
        {step > 0 && <Link href={seatingHref.guide(step - 1)} className="ds-btn is-ghost">{g.previous}</Link>}
        <button type="button" className="ds-btn" onClick={next}>
          {done ? g.seePlan : step === 4 ? g.create : step === 0 && ungrouped(people).length ? g.nextAnyway : g.next}
        </button>
      </div>
    </div>
  );
}
