"use client";

import React, { useState } from "react";
import type { RoomBlock } from "@union/shared";
import { stayRoom } from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { CheckRow, OpenRow } from "../seating/ui";
import type { Stays, Where } from "./useStays";

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** How many people sleep at a place (those who declined left aside). */
export const peopleAt = ({ plan }: Stays, stayId: string) => (plan.byStay.get(stayId) ?? []).flat().length;

/** "Ana Costa and Ben Martin". */
export const fullNames = ({ people, t }: Stays, ids: readonly string[]) => t.names(ids.map((id) => people.get(id)!.fullName));

/** "Ana and Ben", or "5 people". */
export const shortNames = ({ people, t }: Stays, ids: readonly string[]) =>
  ids.length < 3 ? t.names(ids.map((id) => people.get(id)!.name)) : t.people(ids.length);

/** Under a household's names: what it is, who has not said yes, and where the
 *  rest of it sleeps when it is split. */
export function householdNote(s: Stays, ids: readonly string[]): string {
  const { people, plan, stays, t } = s;
  const own = ids.map((id) => people.get(id)!);
  const home = own[0].household;
  const open = own.filter((p) => p.status !== "attending");
  const same = open.length === own.length && open.every((p) => p.status === open[0].status);
  const reply = (p: (typeof own)[number]) => t.reply[p.status as "maybe" | "pending" | "declined"];
  const rest = stays.flatMap((stay) => {
    const there = (plan.byStay.get(stay.id) ?? []).find((h) => people.get(h[0])!.household === home && !ids.includes(h[0]));
    return there ? [t.elsewhere(t.names(there.map((id) => people.get(id)!.name)), stay.name)] : [];
  });
  return [
    ids.length > 1 ? t.household(ids.length, own.some((p) => p.isChild)) : "",
    ...(same ? [reply(open[0])] : open.map((p) => t.replyOf(p.name, reply(p)))),
    ...rest,
  ].filter(Boolean).join(" · ");
}

/** Every household to house, by group, searched and ticked. No limit: the
 *  whole list is there. */
export function HouseholdPicker({ s, picked, onPick }: { s: Stays; picked: string[]; onPick: (ids: string[]) => void }) {
  const { people, plan, t } = s;
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const groupsOf = (ids: string[]) => {
    const own = [...new Set(ids.flatMap((id) => people.get(id)!.groups))];
    return own.length ? own : [t.noGroup];
  };
  // "No group" comes last.
  const groups = [...new Set(plan.waiting.flatMap(groupsOf))].sort((a, b) => Number(a === t.noGroup) - Number(b === t.noGroup));
  const active = group && groups.includes(group) ? group : null;
  const shown = plan.waiting.filter(
    (ids) =>
      (!active || groupsOf(ids).includes(active)) &&
      (!query.trim() || ids.some((id) => plain(people.get(id)!.fullName).includes(plain(query.trim())))),
  );
  const all = shown.flat();
  const allOn = all.length > 0 && all.every((id) => picked.includes(id));
  return (
    <>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} style={{ width: "100%", marginBottom: 12 }} />
      {groups.length > 1 && (
        <div className="ds-chips" role="group" aria-label={t.byGroup}>
          {groups.map((g) => (
            <button key={g} type="button" className="ds-chip" aria-pressed={active === g} onClick={() => setGroup(active === g ? null : g)}>{g}</button>
          ))}
        </div>
      )}
      {all.length > 0 ? (
        <button
          type="button"
          className="ds-link"
          style={{ minHeight: 44 }}
          onClick={() => onPick(allOn ? picked.filter((id) => !all.includes(id)) : [...new Set([...picked, ...all])])}
        >
          {allOn ? t.selectNone : t.selectAll(all.length)}
        </button>
      ) : (
        <p className="ds-quiet">{t.none}</p>
      )}
      {(active ? [active] : groups).map((g) => {
        const rows = active ? shown : shown.filter((ids) => groupsOf(ids)[0] === g);
        return rows.length > 0 && (
          <section key={g} aria-label={g}>
            {groups.length > 1 && <h3 className="ds-label" style={{ margin: "14px 2px 8px" }}>{g}</h3>}
            <ul role="list" className="ds-group">
              {rows.map((ids) => {
                const on = ids.every((id) => picked.includes(id));
                return (
                  <CheckRow
                    key={ids[0]}
                    title={fullNames(s, ids)}
                    sub={householdNote(s, ids)}
                    on={on}
                    onToggle={() => onPick(on ? picked.filter((id) => !ids.includes(id)) : [...new Set([...picked, ...ids])])}
                  />
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}

/** Where these people sleep. One household can be split: untick someone and
 *  they stay where they are. */
export function LodgeSheet({ s, ids, now, onClose, onDone }: {
  s: Stays; ids: string[]; now: Where; onClose: () => void; onDone?: (ids: string[]) => void;
}) {
  const { people, stays, t } = s;
  const [going, setGoing] = useState(ids);
  const oneHome = ids.length > 1 && new Set(ids.map((id) => people.get(id)!.household)).size === 1;
  const at = typeof now === "object" ? now.stay : null;
  const who = shortNames(s, ids);
  const go = async (where: Where, done: string) => {
    onClose();
    if (await s.lodge(going, where, done)) onDone?.(going);
  };
  const goingNames = going.length ? shortNames(s, going) : "";
  const place = (stay: RoomBlock) => {
    const there = peopleAt(s, stay.id);
    const { free } = stayRoom(stay.capacity_people, there);
    const after = stayRoom(stay.capacity_people, there + going.length).over;
    return (
      <OpenRow
        key={stay.id}
        title={stay.name}
        sub={
          stay.id === at ? t.current
          : after > 0 ? <span className="ds-why is-warn">{t.overAfter(after)}</span>
          : free == null ? t.noCapacity : t.free(free)
        }
        disabled={stay.id === at || !going.length}
        onClick={() => void go({ stay: stay.id }, t.housed(goingNames, stay.name))}
      />
    );
  };
  return (
    <DsSheet title={ids.length > 1 ? t.whereTitleMany(who) : t.whereTitle(who)} closeLabel={t.close} onClose={onClose}>
      {oneHome && (
        <section aria-label={t.who}>
          <p className="ds-quiet" style={{ margin: "0 2px 10px" }}>{t.whoSub}</p>
          <ul role="list" className="ds-group" style={{ marginBottom: 18 }}>
            {ids.map((id) => (
              <CheckRow
                key={id}
                title={people.get(id)!.fullName}
                on={going.includes(id)}
                onToggle={() => setGoing(going.includes(id) ? going.filter((x) => x !== id) : [...going, id])}
              />
            ))}
          </ul>
        </section>
      )}
      <ul role="list" className="ds-group" aria-label={t.where}>
        {stays.map(place)}
        {now !== "own" && (
          <OpenRow title={t.ownOption} sub={t.ownOptionSub} disabled={!going.length} onClick={() => void go("own", t.ownDone(goingNames))} />
        )}
        {now !== "waiting" && (
          <OpenRow title={t.backToWaiting} disabled={!going.length} onClick={() => void go("waiting", t.waitingDone(goingNames))} />
        )}
      </ul>
    </DsSheet>
  );
}
