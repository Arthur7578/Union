"use client";

import React, { useState } from "react";
import { BED_KINDS, bedKind, bedsCapacity, roomPlan, stayRoom, type RoomBlock, type StayRoom } from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { Icon, OpenRow } from "../seating/ui";
import { HouseholdPicker, LodgeSheet, bedNote, fullNames, householdNote, namedBeds, shortNames } from "./household";
import { RoomSheet } from "./RoomSheet";
import type { Stays } from "./useStays";

/** The rooms of a place, with their beds and who sleeps in each. Optional: a
 *  hotel stays a number of people. */
export function StayRooms({ s, stay }: { s: Stays; stay: RoomBlock }) {
  const t = s.t.rooms;
  const rooms = s.roomsOf(stay.id);
  const [form, setForm] = useState<{ room?: StayRoom } | null>(null);
  return (
    <section>
      <div className="ds-heading-row">
        <h2 className="ds-h2">{t.title(rooms.length)}</h2>
        <button type="button" className="ds-btn is-ghost is-small" onClick={() => setForm({})}>
          <Icon name="plus" size={16} />
          {t.add}
        </button>
      </div>
      {rooms.length === 0 && <p className="ds-quiet">{t.lead}</p>}
      <BedsDescribed s={s} stay={stay} />
      {rooms.map((room) => <Room key={room.id} s={s} stay={stay} room={room} onEdit={() => setForm({ room })} />)}
      {form && <RoomSheet s={s} stay={stay} room={form.room} onClose={() => setForm(null)} />}
    </section>
  );
}

/** How much of the place its beds describe, against the total when there is
 *  one. Beds beyond the total: the couple say which of the two is right. */
function BedsDescribed({ s, stay }: { s: Stays; stay: RoomBlock }) {
  const t = s.t.rooms;
  const { beds, extra, partial, bare } = s.capacityOf(stay);
  if (beds == null) return null;
  return (
    <div style={{ margin: "0 2px" }}>
      <p className={`ds-num ${extra ? "ds-why is-warn" : "ds-quiet"}`} style={{ margin: 0 }}>{t.bedsFor(beds, stay.capacity_people)}</p>
      {partial && <p className="ds-quiet" style={{ margin: 0 }}>{t.capacityPartial(bare)}</p>}
      {extra > 0 && (
        <>
          <p className="ds-quiet" style={{ margin: 0 }}>{t.extraLead}</p>
          <button type="button" className="ds-btn is-ghost is-small" style={{ marginTop: 8 }} disabled={s.busy} onClick={() => void s.save(stay.id, { capacity_people: beds })}>
            {t.useBeds(beds)}
          </button>
        </>
      )}
    </div>
  );
}

function Room({ s, stay, room, onEdit }: { s: Stays; stay: RoomBlock; room: StayRoom; onEdit: () => void }) {
  const { people, plan, t } = s;
  const [moving, setMoving] = useState<string[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const beds = namedBeds(s, room.id);
  const capacity = bedsCapacity(beds);
  const { byRoom, noRoom } = roomPlan(people, (plan.byStay.get(stay.id) ?? []).flat(), s.spots, s.roomsOf(stay.id));
  const homes = byRoom.get(room.id)!;
  const here = homes.flat();
  const { over, full } = stayRoom(capacity, here.length);
  const after = stayRoom(capacity, here.length + picked.length).over;
  const kinds = BED_KINDS.flatMap((kind) => {
    const n = beds.filter((b) => bedKind(b.kind) === kind).length;
    return n ? [t.rooms.bedCount(kind, n)] : [];
  });
  const crowded = beds.flatMap((b) => {
    const extra = here.filter((id) => s.spots.get(id)?.bed === b.id).length - b.sleeps;
    return extra > 0 ? [t.rooms.bedOver(b.label, extra)] : [];
  });
  const add = async () => {
    setAdding(false);
    if (await s.lodge(picked, { stay: stay.id, room: room.id }, t.rooms.settled(shortNames(s, picked), room.name))) setPicked([]);
  };
  // Those already in the place come first, then everyone still to house.
  const candidates = [...noRoom, ...plan.waiting];
  return (
    <section aria-label={room.name} style={{ marginTop: 20 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, margin: "0 2px 8px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 className="ds-task-title" style={{ margin: 0, overflowWrap: "anywhere" }}>{room.name}</h3>
          <div className="ds-row-sub ds-num" style={{ whiteSpace: "normal" }}>
            {t.occupancy(here.length, capacity)} · {kinds.join(", ") || (
              // People in a room without a known bed: that needs doing.
              here.length ? <span className="ds-why is-warn">{t.rooms.noBeds}</span> : t.rooms.noBeds
            )}
          </div>
          {room.note && <div className="ds-row-sub" style={{ whiteSpace: "normal", overflowWrap: "anywhere" }}>{room.note}</div>}
          {crowded.map((text) => <div key={text} className="ds-row-sub ds-why is-warn">{text}</div>)}
        </div>
        {over > 0 ? <span className="ds-badge is-warn">{t.over(over)}</span> : full && <span className="ds-badge">{t.full}</span>}
        <button type="button" className="ds-link" style={{ minHeight: 44, marginTop: -10 }} aria-label={t.rooms.editNamed(room.name)} onClick={onEdit}>{t.rooms.edit}</button>
      </div>
      <ul role="list" className="ds-group">
        {homes.map((ids) => (
          <OpenRow
            key={ids[0]}
            title={fullNames(s, ids)}
            sub={[bedNote(s, room.id, ids), householdNote(s, ids)].filter(Boolean).join(" · ")}
            onClick={() => setMoving(ids)}
          />
        ))}
        <li>
          <button type="button" className="ds-row is-button" aria-label={t.rooms.putIn(room.name)} onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} />
            <span className="ds-row-title">{t.rooms.put}</span>
          </button>
        </li>
      </ul>
      {moving && <LodgeSheet s={s} ids={moving} now={{ stay: stay.id }} onClose={() => setMoving(null)} />}
      {adding && (
        <DsSheet
          title={t.rooms.putTitle(room.name)}
          closeLabel={t.close}
          onClose={() => setAdding(false)}
          footer={
            <>
              {picked.length > 0 && after > 0 && <p className="ds-why is-warn" style={{ margin: "0 0 8px" }}>{t.overAfter(after)}</p>}
              <button type="button" className="ds-btn" disabled={!picked.length || s.busy} onClick={() => void add()}>{t.addPick(picked.length)}</button>
            </>
          }
        >
          {candidates.length > 0 ? (
            <HouseholdPicker
              s={s}
              picked={picked}
              onPick={setPicked}
              homes={candidates}
              note={(ids) => [noRoom.includes(ids) ? t.rooms.alreadyHere : "", householdNote(s, ids)].filter(Boolean).join(" · ")}
            />
          ) : (
            <p className="ds-quiet">{t.rooms.nobodyLeft}</p>
          )}
        </DsSheet>
      )}
    </section>
  );
}
