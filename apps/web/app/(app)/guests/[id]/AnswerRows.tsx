"use client";

import React from "react";

/** Question-and-answer pairs read back on the guest record. */
export function AnswerRows({
  rows,
  empty,
}: {
  rows: Array<{ key: string; question: string; answer: string | null }>;
  /** What an unanswered question reads as. */
  empty: string;
}) {
  return (
    <dl className="ds-answers">
      {rows.map((row) => (
        <div key={row.key}>
          <dt>{row.question}</dt>
          <dd className={row.answer ? undefined : "is-empty"}>{row.answer ?? empty}</dd>
        </div>
      ))}
    </dl>
  );
}
