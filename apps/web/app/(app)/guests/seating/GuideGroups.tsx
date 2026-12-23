"use client";

import React, { useState } from "react";
import Link from "next/link";
import { COUPLE_IDS, groupHints, households, isCouple, seatGroups, type People } from "@union/shared";
import { useSeating } from "./context";
import { WhoCountsRow } from "./WhoCounts";
import { CheckRow, OpenRow, Sheet } from "./ui";

const coming = (people: People) => [...people.values()].filter((p) => p.counted && !isCouple(p.id));
export const ungrouped = (people: People) => coming(people).filter((p) => !p.group);

type Open = null | { kind: "new" } | { kind: "tick"; group: string } | { kind: "group"; group: string } | { kind: "person"; id: string };

/** Step 1: who knows whom. Groups are the guests' own, saved on their record. */
export function GroupsStep() {
  const { t, people, name, updatePeople, toggleGroup } = useSeating();
  const g = t.guide;
  const [open, setOpen] = useState<Open>(null);
  const [draft, setDraft] = useState("");
  const [ticked, setTicked] = useState<string[]>([]);
  const close = () => setOpen(null);

  const all = coming(people);
  const lost = ungrouped(people);
  const listed = seatGroups(people);
  const groups = listed.map((x) => x.name);
  const hints = groupHints(people);
  const couple = COUPLE_IDS.flatMap((id) => (people.has(id) ? [name(id)] : []));
  const starters = groups.length ? [] : g.starters(couple[0] ?? "", couple[1] ?? "").filter(() => couple.length === 2);
  const assign = (ids: string[], group: string) => void updatePeople(ids, { guest_group: group }, ids.length === 1 ? g.hint(name(ids[0]), group) : g.grouped(ids.length, group));
  const tick = (group: string) => {
    setTicked([]);
    setOpen({ kind: "tick", group });
  };

  return (
    <>
      <p className="ds-lead">{!groups.length ? g.groupsNone : lost.length ? g.groupsSome(all.length - lost.length, all.length) : g.groupsAll}</p>
      <ul role="list" className="ds-group">
        <WhoCountsRow />
      </ul>
      {hints.length > 0 && (
        <>
          <div className="ds-heading-row">
            <h2 className="ds-h2">{g.suggests}</h2>
            {hints.length > 1 && (
              <button type="button" className="ds-link" onClick={async () => {
                for (const group of new Set(hints.map((h) => h.group))) {
                  const ids = hints.filter((h) => h.group === group).map((h) => h.id);
                  await updatePeople(ids, { guest_group: group }, g.grouped(ids.length, group));
                }
              }}>{g.acceptAll}</button>
            )}
          </div>
          <ul role="list" className="ds-group">
            {hints.map((h) => (
              <li key={h.id} className="ds-row">
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{g.hint(name(h.id), h.group)}</span>
                  <span className="ds-row-sub">{h.partner ? g.hintPartner(name(h.from)) : g.hintFamily(name(h.from))}</span>
                </span>
                <button type="button" className="ds-link" style={{ minHeight: 44 }} onClick={() => assign([h.id], h.group)}>{g.accept}</button>
              </li>
            ))}
          </ul>
        </>
      )}
      {lost.length > 0 && (
        <>
          <h2 className="ds-h2">{g.ungrouped(lost.length)}</h2>
          <p style={{ margin: "0 2px 12px", fontSize: 14.5 }}>
            {lost.slice(0, 12).map((p) => p.name).join(", ")}
            {lost.length > 12 && g.andMore(lost.length - 12)}
          </p>
          <p className="ds-quiet" style={{ margin: "0 2px 8px" }}>{g.ungroupedHint}</p>
          <div className="ds-chips" style={{ flexWrap: "wrap" }}>
            {[...groups, ...starters].map((x) => <button key={x} type="button" className="ds-chip" onClick={() => tick(x)}>{x}</button>)}
            <button type="button" className="ds-chip" onClick={() => {
              setDraft("");
              setOpen({ kind: "new" });
            }}>+ {g.newGroup}</button>
          </div>
        </>
      )}
      {groups.length > 0 && (
        <>
          <h2 className="ds-h2">{g.groups(groups.length)}</h2>
          <ul role="list" className="ds-group">
            {listed.map((x) => (
              <OpenRow key={x.name} title={x.name} sub={<>{g.groupSub(x.ids.length, x.counted.length)}<br />{x.ids.slice(0, 5).map(name).join(", ")}{x.ids.length > 5 && g.andMore(x.ids.length - 5)}</>} onClick={() => setOpen({ kind: "group", group: x.name })} />
            ))}
          </ul>
        </>
      )}
      {couple.length > 0 && (
        <>
          <h2 className="ds-h2">{g.missing}</h2>
          <ul role="list" className="ds-group">
            <li className="ds-row">
              <span>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{t.names(couple)}</span>
                <span className="ds-row-sub">{g.coupleCounted}</span>
              </span>
            </li>
            <li className="ds-row">
              <span style={{ flex: 1 }}>
                <span className="ds-row-title" style={{ whiteSpace: "normal" }}>{g.organiserTitle}</span>
                <span className="ds-row-sub">{g.organiserBody}</span>
              </span>
              <Link href="/guests/new" className="ds-link" style={{ padding: "12px 0" }}>{g.organiserAdd}</Link>
            </li>
          </ul>
        </>
      )}

      {open?.kind === "new" && (
        <Sheet title={g.newGroup} onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) tick(draft.trim());
          }}>
            <div className="ds-form-field">
              <label className="ds-label" htmlFor="new-group">{g.newGroupName}</label>
              <input id="new-group" type="text" maxLength={40} value={draft} placeholder={g.newGroupPlaceholder} onChange={(e) => setDraft(e.target.value)} />
            </div>
            <button type="submit" className="ds-btn" style={{ width: "100%" }} disabled={!draft.trim()}>{g.newGroupNext}</button>
          </form>
        </Sheet>
      )}
      {open?.kind === "tick" && (
        <Sheet title={g.whoIn(open.group)} onClose={close} footer={
          <button type="button" className="ds-btn" disabled={!ticked.length} onClick={() => {
            assign(ticked, open.group);
            close();
          }}>{ticked.length ? g.addTo(ticked.length) : g.tick}</button>
        }>
          <ul role="list" className="ds-group">
            {households(people, lost.map((p) => p.id)).map((ids) => {
              const on = ids.every((id) => ticked.includes(id));
              return <CheckRow key={ids[0]} title={ids.map((id) => people.get(id)!.fullName).join(", ")} on={on} onToggle={() => setTicked(on ? ticked.filter((x) => !ids.includes(x)) : [...ticked, ...ids])} />;
            })}
          </ul>
        </Sheet>
      )}
      {open?.kind === "group" && (
        <Sheet title={open.group} onClose={close}>
          <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>{g.groupBody}</p>
          <ul role="list" className="ds-group">
            {(listed.find((x) => x.name === open.group)?.ids ?? []).map((id) => people.get(id)!).map((p) => <OpenRow key={p.id} title={p.fullName} sub={[p.counted ? "" : g.notCounted, p.groups.length > 1 ? p.groups.join(", ") : ""].filter(Boolean).join(" · ") || undefined} onClick={() => setOpen({ kind: "person", id: p.id })} />)}
          </ul>
        </Sheet>
      )}
      {open?.kind === "person" && (
        <Sheet title={g.groupOf(name(open.id))} onClose={close}>
          <p className="ds-quiet" style={{ margin: "0 2px 12px" }}>{g.groupMany}</p>
          <ul role="list" className="ds-group">
            {groups.map((x) => (
              <CheckRow key={x} title={x} on={!!people.get(open.id)?.groups.includes(x)} onToggle={() => void toggleGroup(open.id, x, g.groupsSaved)} />
            ))}
          </ul>
        </Sheet>
      )}
    </>
  );
}
