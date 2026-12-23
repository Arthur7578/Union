"use client";

import React, { useEffect, useState } from "react";
import {
  COUPLE_IDS, RECT_MAX, arrangeHead, chairLimit, closeness, createTable, findSeat, freeChairs, hasWish, households, isCouple, resizeTable,
  seatAt, seatedAt, tableIssues, vacate, type SeatTable,
} from "@union/shared";
import { CoupleTieField, tieColumns, tieValue, useTieName } from "@/components/CoupleTieField";
import { useT } from "@/lib/i18n/client";
import { useSeating } from "./context";
import { CheckRow, Note, OpenRow, Options, Sheet, Stepper } from "./ui";

/** Step 2: who sits with the couple. The table is there on arrival. */
export function HeadStep() {
  const { t, s, plan, people, name, say, change, changePlan } = useSeating();
  const g = t.guide;
  const tieName = useTieName(useCoupleNames());
  const [asking, setAsking] = useState<null | "who" | { id: string }>(null);
  const head = plan.tables.find((x) => x.isHead);
  const couple = COUPLE_IDS.filter((id) => people.has(id));

  // No table for the couple yet: Union makes one, seen and undone here.
  useEffect(() => {
    if (head) return;
    change((x) => {
      const made = createTable(x.plan, { id: crypto.randomUUID(), name: t.form.headName, capacity: 8, shape: "rect", oneSide: true, isHead: true, x: 50, y: 9, rotation: 90 });
      const loose = couple.filter((id) => !findSeat(x.plan.tables, id));
      const seated = arrangeHead({ ...made, seats: made.seats.map((_, i) => loose[i] ?? null) }, people);
      return { autoHead: true, plan: { ...x.plan, tables: [seated, ...x.plan.tables] } };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when there is no such table
  }, [!head]);
  if (!head) return null;

  const update = (fn: (h: SeatTable) => SeatTable, wishes = plan.wishes, tables = plan.tables) => {
    const next = fn(tables.find((x) => x.id === head.id)!);
    const placed = s.autoHead ? arrangeHead(next, people) : next;
    changePlan(() => ({ wishes, tables: tables.map((x) => (x.id === head.id ? placed : x)) }));
  };
  const toggle = (id: string) => {
    // Coming or going, an earlier "on purpose" about this person is over.
    const wishes = plan.wishes.filter((w) => w.kind !== "split" || (w.a !== id && w.b !== id));
    if (head.seats.includes(id)) return update((h) => h, wishes, vacate(plan.tables, [id]));
    const full = !freeChairs(head);
    if (full && head.seats.length >= chairLimit(head.shape) && head.shape === "round") {
      return update((h) => seatAt(resizeTable({ ...h, shape: "rect" }, h.seats.length + 1), [id], people, wishes), wishes);
    }
    if (full && head.seats.length >= RECT_MAX) return say(g.headMax);
    update((h) => seatAt(full ? resizeTable(h, h.seats.length + 1) : h, [id], people, wishes), wishes);
  };

  const rank = (id: string) => closeness(people.get(id)!);
  const here = seatedAt(head);
  const options = [...people.values()].filter((p) => p.counted && (here.includes(p.id) || !findSeat(plan.tables, p.id))).map((p) => p.id);
  const homes = households(people, options);
  const closest = (ids: string[]) => Math.min(...ids.map(rank));
  const off = couple.filter((id) => !here.includes(id));
  const half = here.flatMap((id) => {
    const partner = people.get(id)?.partnerId;
    return partner && !isCouple(id) && !here.includes(partner) && people.get(partner)?.counted && !hasWish(plan.wishes, "split", id, partner)
      ? [{ id, partner }] : [];
  });
  const issues = tableIssues(head, plan, people).filter((i) => i.kind === "apart" || i.kind === "coupleNotSideBySide");
  const sub = (id: string) => {
    const p = people.get(id)!;
    if (isCouple(id)) return "";
    const parents = [...people.values()].filter((x) => p.isChild && x.household === p.household && !x.isChild).map((x) => x.name);
    // A free-text role says nothing by itself ("Flower"): name it as one.
    const role = p.role && closeness({ ...p, tie: null }) === 3 ? g.roleIs(p.role) : p.role;
    return [p.tie && tieName(p.tie), role, p.partnerId ? g.partnerOf(name(p.partnerId)) : parents.length ? g.childOf(parents) : ""].filter(Boolean).join(" · ") || p.groups.join(", ") || t.noGroup;
  };

  return (
    <>
      <p className="ds-lead">{g.headLead(t.names(couple.map(name)) || t.couple)}</p>
      <section className="ds-card" style={{ padding: 16, marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <span>
            <b className="ds-num" style={{ fontSize: 17 }}>{t.chairs(head.seats.length)}</b>
            <span className="ds-row-sub ds-num">{g.headUsed(here.length, freeChairs(head))}</span>
          </span>
          <Stepper label={t.form.count} value={head.seats.length} min={Math.max(2, here.length)} max={chairLimit(head.shape)} onChange={(n) => update((h) => resizeTable(h, n))} />
        </div>
        {head.shape === "rect" && (
          <Options hideLabel label={t.form.sides} value={head.oneSide ? "one" : "two"} onChange={(v) => update((h) => ({ ...h, oneSide: v === "one" }))}
            options={[{ value: "one", label: g.headOneSide, sub: g.headOneSideSub }, { value: "two", label: g.headTwoSides, sub: g.headTwoSidesSub }]} />
        )}
      </section>
      {off.length > 0 && <Note>{g.headOff(t.names(off.map(name)), off.length)}</Note>}
      {half.map(({ id, partner }) => (
        <Note key={id} action={
          <span style={{ display: "flex", gap: 18 }}>
            <button type="button" className="ds-link" onClick={() => toggle(partner)}>{g.headAdd(name(partner))}</button>
            <button type="button" className="ds-link" onClick={() => changePlan((p) => ({ wishes: [...p.wishes.filter((w) => !([w.a, w.b].includes(id) && [w.a, w.b].includes(partner))), { a: id, b: partner, kind: "split" }] }))}>{g.headMeant}</button>
          </span>
        }>
          {g.headHalf(name(id), name(partner))}
        </Note>
      ))}
      {issues.map((i) => <Note key={i.kind + i.a}>{t.issue(i, name)}</Note>)}
      {options.some((id) => !isCouple(id)) && (
        <p className="ds-quiet" style={{ margin: "0 2px 14px" }}>
          {g.roleAsk} <button type="button" className="ds-link" onClick={() => setAsking("who")}>{g.roleAskAction}</button>
        </p>
      )}
      {[-1, 0, 1, 2, 3, 4].map((r) => {
        const ids = homes.filter((h) => closest(h) === r).flatMap((h) => [...h].sort((a, b) => rank(a) - rank(b)));
        return ids.length > 0 && (
          <section key={r}>
            <h2 className="ds-h2">{g.ranks[r + 1]}</h2>
            <ul role="list" className="ds-group">
              {ids.map((id) => <CheckRow key={id} title={people.get(id)!.fullName} sub={sub(id)} on={here.includes(id)} onToggle={() => toggle(id)} />)}
            </ul>
          </section>
        );
      })}

      {asking === "who" && (
        <Sheet title={g.rolePick} onClose={() => setAsking(null)}>
          <ul role="list" className="ds-group">
            {options.filter((id) => !isCouple(id)).map((id) => <OpenRow key={id} title={people.get(id)!.fullName} sub={sub(id)} onClick={() => setAsking({ id })} />)}
          </ul>
        </Sheet>
      )}
      {asking && typeof asking === "object" && (
        <TieAndRole key={asking.id} id={asking.id} onClose={() => setAsking(null)} />
      )}
    </>
  );
}

const useCoupleNames = () => {
  const { people } = useSeating();
  return { partner_one: people.get(COUPLE_IDS[0])?.name, partner_two: people.get(COUPLE_IDS[1])?.name };
};

/** Their family tie and their role: two facts, neither replaces the other. */
function TieAndRole({ id, onClose }: { id: string; onClose: () => void }) {
  const { t, people, name, updatePeople } = useSeating();
  const all = useT();
  const couple = useCoupleNames();
  const p = people.get(id)!;
  const before = tieValue({ couple_tie: p.tie?.kind, couple_tie_to: p.tie?.to });
  const [tie, setTie] = useState(before);
  const [role, setRole] = useState(p.role ?? "");
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const next = { role: role.trim() || null };
    void updatePeople([id], tie === before ? next : { ...next, ...tieColumns(tie) }, t.guide.roleSaved);
    onClose();
  };
  return (
    <Sheet title={t.guide.roleOf(name(id))} onClose={onClose}>
      <form onSubmit={save}>
        <CoupleTieField id="guide-tie" couple={couple} value={tie} onChange={setTie} />
        <div className="ds-form-field">
          <label htmlFor="guide-role" className="ds-label">{all.guests.record.details.role}</label>
          <input id="guide-role" type="text" list="guide-roles" value={role} onChange={(e) => setRole(e.target.value)} placeholder={all.guests.record.details.rolePlaceholder} />
          <datalist id="guide-roles">
            {all.guests.suggestedRoles.map((r) => <option key={r} value={r} />)}
          </datalist>
        </div>
        <button type="submit" className="ds-btn" style={{ width: "100%" }}>{all.common.save}</button>
      </form>
    </Sheet>
  );
}
