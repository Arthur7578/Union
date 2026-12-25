"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { STAY_STATUSES, roomPlan, stayStatus, type RoomBlock, type StayStatus } from "@union/shared";
import { ChevronLeft } from "@/components/icons";
import { DsSheet } from "@/components/DsSheet";
import { Icon, OpenRow, Options } from "../seating/ui";
import { HouseholdPicker, LodgeSheet, fullNames, householdNote, occupancyText, peopleAt, shortNames } from "./household";
import { StayRooms } from "./StayRooms";
import { StayBadge, stayHref } from "./StaysList";
import type { Stays } from "./useStays";

const LIST = "/guests/stays";

/** One place: who sleeps there and in which room, then what it is, and
 *  deleting it. Without a
 *  `stay`, the form to add one. */
export function StayPlace({ s, stay }: { s: Stays; stay?: RoomBlock }) {
  const { t } = s;
  return (
    <>
      <header className="ds-header" style={{ alignItems: "center" }}>
        <Link href={LIST} className="ds-back" aria-label={t.back}>
          <ChevronLeft stroke="currentColor" />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="ds-h1" style={{ fontSize: 27, overflowWrap: "anywhere" }}>{stay?.name ?? t.form.addTitle}</h1>
          {stay && <div className="ds-row-sub ds-num">{occupancyText(s, stay)}</div>}
        </div>
        {stay && <StayBadge s={s} stay={stay} />}
      </header>
      {stay ? (
        <div className="ds-split">
          <div style={{ marginBottom: 28 }}>
            <StayPeople s={s} stay={stay} />
            <StayRooms s={s} stay={stay} />
          </div>
          <div>
            <StayForm s={s} stay={stay} />
            <DeleteStay s={s} stay={stay} />
          </div>
        </div>
      ) : (
        <div className="ds-narrow"><StayForm s={s} /></div>
      )}
    </>
  );
}

function StayForm({ s, stay }: { s: Stays; stay?: RoomBlock }) {
  const t = s.t.form;
  const router = useRouter();
  const [name, setName] = useState(stay?.name ?? "");
  const [price, setPrice] = useState(stay?.price_note ?? "");
  const [note, setNote] = useState(stay?.note ?? "");
  const [capacity, setCapacity] = useState(stay?.capacity_people?.toString() ?? "");
  const [status, setStatus] = useState<StayStatus | null>(stay ? stayStatus(stay.status) : null);
  const typed = stay && !stayStatus(stay.status) ? stay.status?.trim() : "";

  // Once there are beds, they say how many people it sleeps.
  const rooms = s.t.rooms;
  const beds = stay && s.capacityOf(stay);
  const fromBeds = beds?.from === "beds";
  const bare = stay ? s.roomsOf(stay.id).filter((r) => !s.bedsOf(r.id).length).length : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const people = parseInt(capacity, 10);
    const fields = {
      name: name.trim(),
      price_note: price.trim() || null,
      note: note.trim() || null,
      capacity_people: Number.isNaN(people) ? null : Math.max(0, people),
      // Words typed before the list existed stay until a status is picked.
      status: status ?? (typed || null),
    };
    if (stay) return void s.save(stay.id, fields);
    const created = await s.add(fields);
    if (created) router.replace(stayHref(created.id));
  };

  return (
    <form className="ds-card" onSubmit={submit} aria-label={t.details}>
      {stay && <h2 className="ds-h2" style={{ margin: "0 0 14px" }}>{t.details}</h2>}
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="stay-name">{t.name}</label>
        <input id="stay-name" type="text" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder={t.namePlaceholder} />
      </div>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="stay-price">{t.price}</label>
        <input id="stay-price" type="text" maxLength={200} value={price} onChange={(e) => setPrice(e.target.value)} placeholder={t.pricePlaceholder} aria-describedby="stay-price-hint" />
        <p id="stay-price-hint" className="ds-hint">{t.priceHint}</p>
      </div>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="stay-capacity">{t.capacity}</label>
        {fromBeds ? (
          <output id="stay-capacity" className="ds-num" style={{ display: "block", fontWeight: 600 }}>{rooms.capacityFromBeds(beds!.people!)}</output>
        ) : (
          <input id="stay-capacity" type="number" inputMode="numeric" min={0} max={9999} step={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} aria-describedby="stay-capacity-hint" />
        )}
        <p id="stay-capacity-hint" className="ds-hint">
          {fromBeds
            ? `${beds!.partial ? `${rooms.capacityPartial(bare)} ` : ""}${rooms.capacityFromBedsHint(stay!.capacity_people)}`
            : t.capacityHint}{!fromBeds && stay && stay.capacity_people == null && stay.capacity_rooms > 0 && ` ${t.capacityWas(stay.capacity_rooms)}`}
        </p>
      </div>
      <Options label={t.status} value={status} onChange={setStatus} options={STAY_STATUSES.map((value) => ({ value, label: s.t.status[value] }))} />
      {typed && !status && <p className="ds-hint" style={{ marginTop: -8, marginBottom: 14 }}>{t.statusWas(typed)}</p>}
      <div className="ds-form-field">
        <label className="ds-label" htmlFor="stay-note">{t.note}</label>
        <textarea id="stay-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.notePlaceholder} aria-describedby="stay-note-hint" />
        <p id="stay-note-hint" className="ds-hint">{t.noteHint}</p>
      </div>
      <button type="submit" className="ds-btn" style={{ width: "100%", marginTop: 16 }} disabled={s.busy || !name.trim()}>
        {s.busy ? t.saving : stay ? t.save : t.submit}
      </button>
    </form>
  );
}

function StayPeople({ s, stay }: { s: Stays; stay: RoomBlock }) {
  const { people, plan, t } = s;
  const [moving, setMoving] = useState<string[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const homes = plan.byStay.get(stay.id) ?? [];
  // With rooms, this list is who still has none; the others are in theirs.
  const detailed = s.roomsOf(stay.id).length > 0;
  const { noRoom } = roomPlan(people, homes.flat(), s.spots, s.roomsOf(stay.id));
  const listed = detailed ? noRoom : homes;
  const gone = plan.gone.get(stay.id) ?? [];
  const add = async () => {
    setAdding(false);
    if (await s.lodge(picked, { stay: stay.id }, t.housed(shortNames(s, picked), stay.name))) setPicked([]);
  };
  return (
    <section>
      <div className="ds-heading-row" style={{ marginTop: 0 }}>
        <h2 className="ds-h2">{t.here(homes.flat().length)}</h2>
        {plan.waiting.length > 0 && (
          <button type="button" className="ds-btn is-ghost is-small" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} />
            {t.addPeople}
          </button>
        )}
      </div>
      {detailed && noRoom.length > 0 && (
        <>
          <h3 className="ds-label" style={{ margin: "0 2px 4px" }}>{t.rooms.noRoom(noRoom.flat().length)}</h3>
          <p className="ds-quiet" style={{ margin: "0 2px 10px" }}>{t.rooms.noRoomLead}</p>
        </>
      )}
      {listed.length > 0 ? (
        <ul role="list" className="ds-group">
          {listed.map((ids) => <OpenRow key={ids[0]} title={fullNames(s, ids)} sub={householdNote(s, ids)} onClick={() => setMoving(ids)} />)}
        </ul>
      ) : (
        homes.length === 0 && <p className="ds-quiet">{t.nobody}</p>
      )}
      {gone.length > 0 && (
        <>
          <h3 className="ds-h2">{t.gone}</h3>
          <ul role="list" className="ds-group">
            {gone.map((id) => {
              const { name, fullName } = people.get(id)!;
              return (
                <li key={id} className="ds-row is-static">
                  <span className="ds-row-title" style={{ flex: 1, minWidth: 0, whiteSpace: "normal" }}>{fullName}</span>
                  <button type="button" className="ds-link" style={{ minHeight: 44 }} disabled={s.busy} aria-label={t.releaseNamed(name)} onClick={() => void s.lodge([id], "waiting", t.form.saved)}>
                    {t.release}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {moving && <LodgeSheet s={s} ids={moving} now={{ stay: stay.id }} onClose={() => setMoving(null)} />}
      {adding && (
        <DsSheet
          title={t.addPeopleTo(stay.name)}
          closeLabel={t.close}
          onClose={() => setAdding(false)}
          footer={<button type="button" className="ds-btn" disabled={!picked.length} onClick={() => void add()}>{t.addPick(picked.length)}</button>}
        >
          <HouseholdPicker s={s} picked={picked} onPick={setPicked} />
        </DsSheet>
      )}
    </section>
  );
}

function DeleteStay({ s, stay }: { s: Stays; stay: RoomBlock }) {
  const { t } = s;
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const remove = async () => {
    setAsking(false);
    if (await s.remove(stay)) router.replace(LIST);
  };
  return (
    <>
      <div style={{ textAlign: "center", marginTop: 26 }}>
        <button type="button" className="ds-link is-danger" style={{ minHeight: 44 }} disabled={s.busy} onClick={() => setAsking(true)}>{t.remove}</button>
      </div>
      {asking && (
        <DsSheet
          title={t.removeTitle(stay.name)}
          closeLabel={t.close}
          onClose={() => setAsking(false)}
          footer={
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="ds-btn is-ghost" onClick={() => setAsking(false)}>{t.cancel}</button>
              <button type="button" className="ds-btn is-ghost" style={{ color: "var(--ds-danger)" }} onClick={() => void remove()}>{t.removeConfirm}</button>
            </div>
          }
        >
          <p style={{ margin: 0 }}>{t.removeBody(peopleAt(s, stay.id))}</p>
        </DsSheet>
      )}
    </>
  );
}
