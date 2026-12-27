"use client";

import React, { useState } from "react";
import { bedKind, bedNumbers, bedsCapacity, isCouple, stayRoom, type RoomBlock, type StayRoom } from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { CheckRow, OpenRow } from "../seating/ui";
import type { Stays, Where } from "./useStays";

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** How many people sleep at a place (those who declined left aside). */
export const peopleAt = ({ plan }: Stays, stayId: string) => (plan.byStay.get(stayId) ?? []).flat().length;

/** "8 of 10 people", or what is known without a
 *  total while some rooms have no beds yet. */
export function occupancyText(s: Stays, stay: RoomBlock): string {
  const n = peopleAt(s, stay.id);
  const { people, partial } = s.capacityOf(stay);
  return partial ? s.t.rooms.atLeast(n, people!) : s.t.occupancy(n, people);
}

/** A room's beds with the name each goes by: "Single bed 2". */
export function namedBeds(s: Stays, roomId: string) {
  const beds = s.bedsOf(roomId);
  const numbers = bedNumbers(beds);
  return beds.map((b) => ({ ...b, label: s.t.rooms.bed(bedKind(b.kind), numbers.get(b.id) ?? null) }));
}

/** Which bed each of these people has, all in the same room. */
export function bedNote(s: Stays, roomId: string, ids: readonly string[]): string {
  const at = (bed: string) => ids.filter((id) => s.spots.get(id)?.bed === bed);
  return namedBeds(s, roomId)
    .filter((b) => at(b.id).length)
    .map((b) => (at(b.id).length === ids.length ? b.label : s.t.replyOf(s.t.names(at(b.id).map((id) => s.people.get(id)!.name)), b.label)))
    .join(" · ");
}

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
  const here = s.spots.get(ids[0])?.stay;
  const names = (who: string[]) => t.names(who.map((id) => people.get(id)!.name));
  const rest = stays.flatMap((stay) => {
    const there = (plan.byStay.get(stay.id) ?? []).flat().filter((id) => people.get(id)!.household === home && !ids.includes(id));
    if (!there.length) return [];
    if (stay.id !== here) return [t.elsewhere(names(there), stay.name)];
    // Same house: say which room, and who has none yet.
    return [...new Set(there.map((id) => s.spots.get(id)?.room ?? null))].map((room) => {
      const who = names(there.filter((id) => (s.spots.get(id)?.room ?? null) === room));
      const name = s.roomsOf(stay.id).find((r) => r.id === room)?.name;
      return name ? t.rooms.inRoom(who, name) : t.replyOf(who, t.rooms.noRoomAny);
    });
  });
  return [
    home === "couple" ? t.rooms.couple : ids.length > 1 ? t.household(ids.length, own.some((p) => p.isChild)) : "",
    ...(same ? [reply(open[0])] : open.map((p) => t.replyOf(p.name, reply(p)))),
    ...rest,
  ].filter(Boolean).join(" · ");
}

/** Every household to house (or those of `homes`), by group, searched and
 *  ticked. No limit: the whole list is there. */
export function HouseholdPicker({ s, picked, onPick, homes = s.plan.waiting, note = (ids) => householdNote(s, ids) }: {
  s: Stays; picked: string[]; onPick: (ids: string[]) => void; homes?: string[][]; note?: (ids: string[]) => string;
}) {
  const { people, t } = s;
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const groupsOf = (ids: string[]) => {
    if (ids.some(isCouple)) return [t.rooms.couple];
    const own = [...new Set(ids.flatMap((id) => people.get(id)!.groups))];
    return own.length ? own : [t.noGroup];
  };
  // The couple comes first, "No group" last.
  const rank = (g: string) => (g === t.rooms.couple ? -1 : g === t.noGroup ? 1 : 0);
  const groups = [...new Set(homes.flatMap(groupsOf))].sort((a, b) => rank(a) - rank(b));
  const active = group && groups.includes(group) ? group : null;
  const shown = homes.filter(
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
                    sub={note(ids)}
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

/** Where these people sleep: another room or bed of the place they are in, or
 *  another place. One household can be split: untick someone and they stay
 *  where they are. */
export function LodgeSheet({ s, ids, now, onClose, onDone }: {
  s: Stays; ids: string[]; now: Where; onClose: () => void; onDone?: (ids: string[]) => void;
}) {
  const { people, stays, t } = s;
  const [going, setGoing] = useState(ids);
  const oneHome = ids.length > 1 && new Set(ids.map((id) => people.get(id)!.household)).size === 1;
  const at = typeof now === "object" ? now.stay : null;
  const rooms = at ? s.roomsOf(at) : [];
  const spots = ids.map((id) => s.spots.get(id));
  const room = rooms.find((r) => spots.every((x) => x?.room === r.id));
  const beds = room ? namedBeds(s, room.id) : [];
  const hasBed = spots.some((x) => x?.bed);
  const who = shortNames(s, ids);
  const go = async (where: Where, done: string) => {
    onClose();
    if (await s.lodge(going, where, done)) onDone?.(going);
  };
  const goingNames = going.length ? shortNames(s, going) : "";
  const place = (stay: RoomBlock) => {
    const there = peopleAt(s, stay.id);
    const { people: capacity, partial } = s.capacityOf(stay);
    const { free } = stayRoom(capacity, there, partial);
    const after = stayRoom(capacity, there + going.length, partial).over;
    return (
      <OpenRow
        key={stay.id}
        title={stay.name}
        sub={
          stay.id === at ? t.current
          : after > 0 ? <span className="ds-why is-warn">{partial ? t.rooms.missing(after) : t.overAfter(after)}</span>
          : partial ? t.rooms.atLeastFree(capacity!) : free == null ? t.noCapacity : t.free(free)
        }
        disabled={stay.id === at || !going.length}
        onClick={() => void go({ stay: stay.id }, t.housed(goingNames, stay.name))}
      />
    );
  };
  /** A room or a bed: `sleeps` people, some already there. */
  const spot = (key: string, title: string, sleeps: number | null, there: string[], where: Where) => {
    const current = ids.every((id) => there.includes(id));
    const others = there.filter((id) => !going.includes(id));
    const { free } = stayRoom(sleeps, others.length);
    const after = stayRoom(sleeps, others.length + going.length).over;
    return (
      <OpenRow
        key={key}
        title={title}
        sub={[
          current ? t.current
          : after > 0 ? <span key="over" className="ds-why is-warn">{t.overAfter(after)}</span>
          : free == null ? t.rooms.noBeds : t.free(free),
          others.length > 0 && !current && <span key="who">{` · ${shortNames(s, others)}`}</span>,
        ]}
        disabled={current || !going.length}
        onClick={() => void go(where, t.rooms.settled(goingNames, title))}
      />
    );
  };
  const housed = at ? (s.plan.byStay.get(at) ?? []).flat() : [];
  const inRoom = (r: StayRoom) => housed.filter((id) => s.spots.get(id)?.room === r.id);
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
      {room && (beds.length > 1 || hasBed) && (
        <>
          <h3 className="ds-label" style={{ margin: "0 2px 8px" }}>{t.rooms.bedPick}</h3>
          <ul role="list" className="ds-group" aria-label={t.rooms.bedPick} style={{ marginBottom: 18 }}>
            {beds.map((b) =>
              spot(b.id, b.label, b.sleeps, inRoom(room).filter((id) => s.spots.get(id)?.bed === b.id), { stay: at!, room: room.id, bed: b.id }))}
            {hasBed && (
              <OpenRow title={t.rooms.anyBed} disabled={!going.length} onClick={() => void go({ stay: at!, room: room.id }, t.rooms.settled(goingNames, room.name))} />
            )}
          </ul>
        </>
      )}
      {rooms.length > 0 && (
        <>
          <h3 className="ds-label" style={{ margin: "0 2px 8px" }}>{t.rooms.room}</h3>
          <ul role="list" className="ds-group" aria-label={t.rooms.room} style={{ marginBottom: 18 }}>
            {rooms.map((r) => spot(r.id, r.name, bedsCapacity(s.bedsOf(r.id)), inRoom(r), { stay: at!, room: r.id }))}
            {spots.some((x) => x?.room) && (
              <OpenRow title={t.rooms.noRoomOption} sub={t.rooms.noRoomOptionSub} disabled={!going.length} onClick={() => void go({ stay: at! }, t.rooms.settled(goingNames, t.rooms.noRoomAny))} />
            )}
          </ul>
          <h3 className="ds-label" style={{ margin: "0 2px 8px" }}>{t.rooms.otherPlace}</h3>
        </>
      )}
      <ul role="list" className="ds-group" aria-label={t.where}>
        {(rooms.length ? stays.filter((x) => x.id !== at) : stays).map(place)}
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
