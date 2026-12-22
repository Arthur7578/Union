"use client";

import React, { useState } from "react";
import { seatingHref, useSeating } from "./context";
import { WishSheet } from "./peopleSheets";
import { Head, Icon } from "./ui";

/** People to seat together or to keep apart: a page, and a step of the guide. */
export function Wishes() {
  const { t, plan, name, changePlan } = useSeating();
  const [adding, setAdding] = useState<"near" | "apart" | null>(null);
  return (
    <>
      {(["near", "apart"] as const).map((kind) => {
        const pairs = plan.wishes.filter((w) => w.kind === kind);
        return (
          <section key={kind} aria-labelledby={`wish-${kind}`}>
            <div className="ds-heading-row">
              <h2 className="ds-h2" id={`wish-${kind}`}>{t.wishes[kind]}</h2>
              <button type="button" className="ds-btn is-ghost" onClick={() => setAdding(kind)} aria-label={`${t.wishes.add}: ${t.wishes[kind]}`}>
                <Icon name="plus" size={16} />
                {t.wishes.add}
              </button>
            </div>
            <p className="ds-quiet" style={{ margin: "0 2px 10px" }}>{t.wishes[kind === "near" ? "nearSub" : "apartSub"]}</p>
            {pairs.length > 0 && (
              <ul role="list" className="ds-group">
                {pairs.map((w) => (
                  <li key={w.a + w.b} className="ds-row">
                    <span style={{ flex: 1, fontWeight: 600 }}>{t.wishes.pair(name(w.a), name(w.b))}</span>
                    <button type="button" className="ds-back" aria-label={t.wishes.remove(name(w.a), name(w.b))}
                      onClick={() => changePlan((p) => ({ wishes: p.wishes.filter((x) => x !== w) }), t.wishes.removed)}>
                      <Icon name="close" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      {adding && <WishSheet kind={adding} onClose={() => setAdding(null)} />}
    </>
  );
}

export function WishesView() {
  const { t } = useSeating();
  return (
    <div className="ds-narrow">
      <Head title={t.home.wishes} sub={t.wishes.lead} back={seatingHref.tables} />
      <Wishes />
    </div>
  );
}
