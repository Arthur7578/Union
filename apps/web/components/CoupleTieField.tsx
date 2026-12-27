"use client";

import React from "react";
import { COUPLE_TIES, coupleTie, type CoupleTie } from "@union/shared";
import { useT } from "@/lib/i18n/client";

type Couple = { partner_one?: string | null; partner_two?: string | null } | null | undefined;

/** "parent:one", as one value: a tie is never half set. */
export const tieValue = (g: { couple_tie?: string | null; couple_tie_to?: string | null }) => {
  const tie = coupleTie(g);
  return tie ? `${tie.kind}:${tie.to}` : "";
};
export const tieColumns = (value: string) => {
  const [couple_tie, couple_tie_to] = value.split(":");
  return { couple_tie: couple_tie || null, couple_tie_to: couple_tie_to || null };
};

/** Every tie on offer. "Both" only where it can be true: their child, or a
 *  relative of both; nobody is a parent of both. */
export const TIE_OPTIONS: CoupleTie[] = COUPLE_TIES.flatMap((kind) =>
  (kind === "child" || kind === "family" ? (["one", "two", "both"] as const) : (["one", "two"] as const)).map((to) => ({ kind, to })),
);

/** Names a tie: "Parent of Margot". */
export function useTieName(couple: Couple) {
  const w = useT().guests.tie;
  const one = couple?.partner_one?.trim() || w.partner(1);
  const two = couple?.partner_two?.trim() || w.partner(2);
  return (tie: CoupleTie) => w.of[tie.kind](tie.to === "one" ? one : tie.to === "two" ? two : w.both(one, two));
}

/** A guest's family tie to the couple, apart from their role. */
export function CoupleTieField({ id, couple, value, onChange }: { id: string; couple: Couple; value: string; onChange: (value: string) => void }) {
  const w = useT().guests.tie;
  const nameOf = useTieName(couple);
  const options = TIE_OPTIONS.map((tie) => ({ value: `${tie.kind}:${tie.to}`, label: nameOf(tie) }));
  // A pair the list does not offer is still shown as it is.
  const [couple_tie, couple_tie_to] = value.split(":");
  const own = coupleTie({ couple_tie, couple_tie_to });
  if (own && !options.some((o) => o.value === value)) options.push({ value, label: nameOf(own) });
  return (
    <div className="ds-form-field">
      <label htmlFor={id} className="ds-label">{w.label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={`${id}-hint`}>
        <option value="">{w.none}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <p id={`${id}-hint`} className="ds-hint">{w.hint}</p>
    </div>
  );
}
