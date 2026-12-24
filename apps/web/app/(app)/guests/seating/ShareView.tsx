"use client";

import React, { useState } from "react";
import { seatingHref, useSeating } from "./context";
import { CheckRow, Head } from "./ui";

/** What to pass on: the cards chair by chair, and the covers for the caterer. */
export function ShareView() {
  const { t, plan, people, name, diets, say } = useSeating();
  const [kind, setKind] = useState<"cards" | "caterer">("cards");
  /** Ticked on this phone, for the time of the visit. */
  const [placed, setPlaced] = useState<string[]>([]);
  const tables = plan.tables
    .map((table) => ({
      table,
      seats: table.seats.flatMap((id, i) => (id && people.get(id)?.status !== "declined" ? [{ id, chair: i + 1, person: people.get(id)! }] : [])),
    }))
    .filter((x) => x.seats.length);

  const text = () =>
    tables
      .map(({ table, seats }) =>
        [
          `${table.name} (${t.people(seats.length)})`,
          ...(kind === "cards"
            ? seats.map((s) => `${s.chair}. ${s.person.fullName}${diets.get(s.id) ? ` (${diets.get(s.id)})` : ""}`)
            : seats.filter((s) => diets.get(s.id)).map((s) => t.share.diet(s.person.fullName, s.chair, diets.get(s.id)!))),
          ...(table.note ? [table.note] : []),
        ].join("\n"),
      )
      .join("\n\n");
  const copy = () => navigator.clipboard.writeText(text()).then(() => say(t.share.copied), () => say(t.share.copyFailed));

  return (
    <div className="ds-narrow">
      <Head title={t.share.title} back={seatingHref.tables} />
      <div className="ds-segments is-screen-only" role="group" aria-label={t.share.label}>
        {(["cards", "caterer"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{t.share[k]}</button>
        ))}
      </div>
      <p className="ds-quiet" style={{ margin: "0 2px 14px" }}>{kind === "cards" ? t.share.cardsLead : t.share.catererLead}</p>
      {!tables.length && <p className="ds-quiet">{t.share.empty}</p>}
      {kind === "cards"
        ? tables.map(({ table, seats }) => (
            <section key={table.id} aria-label={table.name}>
              <h2 className="ds-h2">
                {table.name}{" "}
                <span className="ds-row-sub ds-num is-screen-only" style={{ display: "inline", fontWeight: 400 }}>
                  {t.share.placed(seats.filter((s) => placed.includes(s.id)).length, seats.length)}
                </span>
              </h2>
              <ul role="list" className="ds-group">
                {seats.map((s) => {
                  const on = placed.includes(s.id);
                  return (
                    <CheckRow
                      key={s.id}
                      before={<b className="ds-num" style={{ width: 26, textAlign: "center" }}>{s.chair}</b>}
                      title={s.person.fullName}
                      sub={[s.person.status === "attending" ? "" : t.status[s.person.status], diets.get(s.id)].filter(Boolean).join(", ")}
                      on={on}
                      onToggle={() => setPlaced(on ? placed.filter((x) => x !== s.id) : [...placed, s.id])}
                    />
                  );
                })}
              </ul>
            </section>
          ))
        : tables.length > 0 && (
            <ul role="list" className="ds-group">
              {tables.map(({ table, seats }) => {
                const kids = seats.filter((s) => s.person.isChild).length;
                return (
                  <li key={table.id} className="ds-row">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="ds-row-title">{table.name}</span>
                      <span className="ds-row-sub">{[t.share.adults(seats.length - kids), kids ? t.share.children(kids) : ""].filter(Boolean).join(", ")}</span>
                      {seats.filter((s) => diets.get(s.id)).map((s) => (
                        <span key={s.id} className="ds-row-sub ds-why is-warn">{t.share.diet(name(s.id), s.chair, diets.get(s.id)!)}</span>
                      ))}
                      {table.note && <span className="ds-row-sub">{table.note}</span>}
                    </span>
                    <b className="ds-num">{seats.length}</b>
                  </li>
                );
              })}
            </ul>
          )}
      {tables.length > 0 && (
        <div className="ds-dock">
          <button type="button" className="ds-btn is-ghost" onClick={() => window.print()}>{t.share.print}</button>
          <button type="button" className="ds-btn" onClick={copy}>{t.share.copy}</button>
        </div>
      )}
    </div>
  );
}

