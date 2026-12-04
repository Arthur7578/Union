"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { cateringSummary, guestDiets, guestsCsv } from "@union/shared";
import { useWedding } from "@/lib/wedding";
import { useT, useLocale } from "@/lib/i18n/client";
import { fetchRsvpAnswersByGuest, fetchSeatingTables } from "@/lib/data";
import { ChevronLeft } from "@/components/icons";
import { useGuests } from "../useGuests";

/**
 * Guests › Hosting › Caterer & export: the headcount, the children and the
 * dietary needs a caterer asks for, read from the replies so far, and the
 * whole list as a CSV file.
 */
export default function GuestsCateringPage() {
  const t = useT();
  const { locale } = useLocale();
  const c = t.guests.catering;
  const { wedding } = useWedding();
  const { guests } = useGuests(wedding?.id);
  const [answers, setAnswers] = useState<Map<string, Record<string, string | string[]>> | null>(null);
  const [tableNames, setTableNames] = useState<Map<string, string>>(new Map());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!wedding) return;
    let ok = true;
    fetchRsvpAnswersByGuest(wedding.id).then(
      (a) => ok && setAnswers(a),
      () => {
        if (!ok) return;
        setFailed(true);
        setAnswers(new Map());
      },
    );
    // A missing table name only leaves that column blank in the file.
    fetchSeatingTables(wedding.id).then(
      (tables) => ok && setTableNames(new Map(tables.map((tb) => [tb.id, tb.name]))),
      () => {},
    );
    return () => {
      ok = false;
    };
  }, [wedding]);

  const diets = useMemo(
    () => (guests && answers ? guestDiets(guests, answers) : null),
    [guests, answers],
  );
  const summary = useMemo(
    () => (guests && diets ? cateringSummary(guests, diets) : null),
    [guests, diets],
  );

  if (!wedding) return null;

  const download = () => {
    if (!guests || !diets) return;
    const csv = guestsCsv(guests, {
      labels: { ...c.csv, replies: t.guests.hub.replied },
      diets,
      tableNames,
      separator: locale === "fr" ? ";" : ",",
    });
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${c.fileName}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="u-main ds ds-wide">
      <div className="ds-narrow">
        <header className="ds-header" style={{ alignItems: "center", justifyContent: "flex-start" }}>
          <Link href="/guests/hosting" className="ds-back" aria-label={c.back}>
            <ChevronLeft stroke="currentColor" />
          </Link>
          <h1 className="ds-h1" style={{ fontSize: 30 }}>
            {c.title}
          </h1>
        </header>
        <p className="ds-quiet" style={{ margin: "0 2px 6px" }}>
          {c.lead}
        </p>

        {failed && (
          <p role="alert" className="ds-banner" style={{ marginTop: 12 }}>
            {c.loadError}
          </p>
        )}

        <section aria-labelledby="ds-cat-head">
          <h2 id="ds-cat-head" className="ds-h2">
            {c.headcountTitle}
          </h2>
          {summary === null ? (
            <span className="ds-skeleton" style={{ display: "block", height: 120 }} />
          ) : (
            <>
              <ul role="list" className="ds-group">
                {(
                  [
                    [c.coming, summary.coming],
                    [c.maybe, summary.maybe],
                    [c.children, summary.childrenComing],
                  ] as const
                ).map(([label, n]) => (
                  <li key={label} className="ds-row">
                    <span className="ds-row-title" style={{ flex: 1 }}>
                      {label}
                    </span>
                    <span className="ds-row-title ds-num">{n}</span>
                  </li>
                ))}
              </ul>
              {summary.comingAgeUnknown > 0 && (
                <p className="ds-quiet" style={{ margin: "10px 2px 0" }}>
                  {c.ageUnknown(summary.comingAgeUnknown)}
                </p>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="ds-cat-diets">
          <h2 id="ds-cat-diets" className="ds-h2">
            {c.dietsTitle}
            {summary && summary.diets.length > 0 && (
              <span className="ds-quiet ds-num"> · {c.dietsCount(summary.diets.length)}</span>
            )}
          </h2>
          {summary === null ? null : summary.diets.length === 0 ? (
            <p className="ds-quiet" style={{ margin: "0 2px" }}>
              {c.dietsEmpty}
            </p>
          ) : (
            <ul role="list" aria-label={c.dietsTitle} className="ds-group">
              {summary.diets.map((d) => (
                <li key={d.guestId}>
                  <Link href={`/guests/${d.guestId}`} className="ds-row">
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span className="ds-row-title">{d.name}</span>
                      <span className="ds-row-sub">{d.note}</span>
                    </span>
                    {d.reply === "maybe" && <span className="ds-row-sub ds-status is-maybe">{c.maybeTag}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="ds-cat-export" className="ds-card" style={{ marginTop: 30 }}>
          <h2 id="ds-cat-export" className="ds-h2" style={{ marginTop: 0 }}>
            {c.exportTitle}
          </h2>
          <p className="ds-quiet" style={{ margin: "0 0 16px" }}>
            {c.exportBody}
          </p>
          <button type="button" className="ds-btn" onClick={download} disabled={!guests || !diets}>
            {c.exportButton}
          </button>
        </section>
      </div>
    </main>
  );
}
