"use client";

import React, { useId, useState } from "react";
import {
  BED_KINDS, BED_SLEEPS, BED_SLEEPS_MAX, bedKind, bedNumbers, bedsCapacity, nextRoomName, roomNames, type BedKind, type RoomBlock, type StayRoom,
} from "@union/shared";
import { DsSheet } from "@/components/DsSheet";
import { Stepper } from "@/components/Stepper";
import { Icon } from "../seating/ui";
import type { Stays } from "./useStays";

type Draft = { id: string; kind: string; sleeps: number };
const MAX_ALIKE = 20;

/** Describes a room: a name and its beds, one tap each. Adding stays open for
 *  the next room, and can make several alike at once, so that a big house is
 *  quick to enter on a phone. */
export function RoomSheet({ s, stay, room, onClose }: { s: Stays; stay: RoomBlock; room?: StayRoom; onClose: () => void }) {
  const t = s.t.rooms;
  const rooms = s.roomsOf(stay.id);
  const [name, setName] = useState(room?.name ?? nextRoomName(t.numbered, rooms.map((r) => r.name)));
  const [note, setNote] = useState(room?.note ?? "");
  const [beds, setBeds] = useState<Draft[]>(() => (room ? s.bedsOf(room.id).map(({ id, kind, sleeps }) => ({ id, kind, sleeps })) : []));
  const [count, setCount] = useState(1);
  const [asking, setAsking] = useState(false);
  const id = useId();
  const numbers = bedNumbers(beds);
  const total = bedsCapacity(beds);
  const names = roomNames(name, count, rooms.map((r) => r.name));
  const ready = !!name.trim() && !s.busy;

  const save = async () => {
    if (!room || !ready) return;
    const input = { id: room.id, name: name.trim(), note: note.trim() || null, sort_order: room.sort_order, beds };
    if (await s.saveRooms(stay.id, [input], s.t.form.saved)) onClose();
  };
  const add = async (then: "next" | "close") => {
    if (!ready) return;
    const last = Math.max(0, ...rooms.map((r) => r.sort_order));
    const inputs = names.map((one, i) => ({
      id: crypto.randomUUID(), name: one, note: note.trim() || null, sort_order: last + i + 1,
      beds: beds.map((b) => ({ ...b, id: crypto.randomUUID() })),
    }));
    if (!(await s.saveRooms(stay.id, inputs, t.form.added(names)))) return;
    if (then === "close") return onClose();
    setName(nextRoomName(t.numbered, [...rooms.map((r) => r.name), ...names]));
    setNote("");
    setBeds([]);
    setCount(1);
  };

  const notice = s.notice && <p role="status" className="ds-quiet" style={{ margin: 0, padding: "8px 18px" }}>{s.notice.text}</p>;
  if (room && asking) {
    const here = [...s.people.keys()].filter((g) => s.spots.get(g)?.room === room.id && s.people.get(g)!.status !== "declined").length;
    return (
      <DsSheet
        key="delete"
        title={t.removeTitle(room.name)}
        closeLabel={s.t.close}
        onClose={() => setAsking(false)}
        notice={notice}
        footer={
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="ds-btn is-ghost" onClick={() => setAsking(false)}>{s.t.cancel}</button>
            <button type="button" className="ds-btn is-ghost" style={{ color: "var(--ds-danger)" }} disabled={s.busy} onClick={async () => { if (await s.removeRoom(room)) onClose(); }}>{s.t.removeConfirm}</button>
          </div>
        }
      >
        <p style={{ margin: 0 }}>{t.removeBody(here)}</p>
      </DsSheet>
    );
  }
  return (
    <DsSheet
      key="form"
      title={room ? t.editNamed(room.name) : t.addTitle}
      closeLabel={s.t.close}
      onClose={onClose}
      notice={notice}
      footer={
        room ? (
          <button type="button" className="ds-btn" disabled={!ready} onClick={() => void save()}>{t.form.save}</button>
        ) : (
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="ds-btn is-ghost" style={{ padding: "0 8px" }} disabled={!ready} onClick={() => void add("close")}>{t.form.addClose}</button>
            <button type="button" className="ds-btn" style={{ padding: "0 8px" }} disabled={!ready} onClick={() => void add("next")}>{t.form.addNext}</button>
          </div>
        )
      }
    >
      {/* Closed while saving: the form is emptied for the next room once this
          one is stored, and would take with it what is typed meanwhile. */}
      <fieldset disabled={s.busy} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <div className="ds-form-field">
        <label className="ds-label" htmlFor={`${id}-name`}>{t.form.name}</label>
        <input id={`${id}-name`} type="text" maxLength={76} value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => !room && e.target.select()} />
      </div>
      <div className="ds-form-field" role="group" aria-label={t.form.beds}>
        <span className="ds-label" aria-hidden>{t.form.beds}</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {BED_KINDS.map((kind: BedKind) => (
            <button key={kind} type="button" className="ds-chip" aria-label={t.form.addBed(t.bed(kind, null))} disabled={beds.length >= 40} onClick={() => setBeds((all) => [...all, { id: crypto.randomUUID(), kind, sleeps: BED_SLEEPS[kind] }])}>
              <Icon name="plus" size={14} /> {t.bed(kind, null)}
            </button>
          ))}
        </div>
        {beds.length === 0 && <p className="ds-hint">{t.form.bedsHint}</p>}
        {beds.length > 0 && (
          <ul role="list" className="ds-group" style={{ marginTop: 12 }}>
            {beds.map((b) => {
              const label = t.bed(bedKind(b.kind), numbers.get(b.id) ?? null);
              return (
                <li key={b.id} className="ds-row is-static" style={{ gap: 6 }}>
                  <span className="ds-row-title" style={{ flex: 1, minWidth: 0, whiteSpace: "normal" }}>{label}</span>
                  {BED_SLEEPS_MAX[bedKind(b.kind)] === 1 ? (
                    <span className="ds-row-sub ds-num">{s.t.people(b.sleeps)}</span>
                  ) : (
                    <Stepper label={t.form.sleeps(label)} value={b.sleeps} min={1} max={BED_SLEEPS_MAX[bedKind(b.kind)]} onChange={(sleeps) => setBeds((all) => all.map((x) => (x.id === b.id ? { ...x, sleeps } : x)))} />
                  )}
                  <button type="button" className="ds-back" style={{ width: 44, height: 44, flexShrink: 0 }} aria-label={t.form.removeBed(label)} onClick={() => setBeds((all) => all.filter((x) => x.id !== b.id))}>
                    <Icon name="close" size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {total != null && <p className="ds-hint ds-num" aria-live="polite">{t.form.total(total)}</p>}
        {beds.some((b) => BED_SLEEPS_MAX[bedKind(b.kind)] === 2) && <p className="ds-hint">{t.form.doubleHint}</p>}
      </div>
      {!room && (
        <div className="ds-form-field" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span style={{ minWidth: 0 }}>
            <span className="ds-label" style={{ margin: 0 }}>{t.form.alike}</span>
            {count > 1 && name.trim() && <span className="ds-hint" style={{ display: "block", overflowWrap: "anywhere" }}>{t.form.alikeNames(names[0], names[names.length - 1])}</span>}
          </span>
          <Stepper label={t.form.alike} value={count} min={1} max={MAX_ALIKE} onChange={setCount} />
        </div>
      )}
      <div className="ds-form-field">
        <label className="ds-label" htmlFor={`${id}-note`}>{t.form.note}</label>
        <input id={`${id}-note`} type="text" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.form.notePlaceholder} aria-describedby={`${id}-hint`} />
        <p id={`${id}-hint`} className="ds-hint">{t.form.noteHint}</p>
      </div>
      {room && (
        <div style={{ textAlign: "center" }}>
          <button type="button" className="ds-link is-danger" style={{ minHeight: 44 }} disabled={s.busy} onClick={() => setAsking(true)}>{t.remove}</button>
        </div>
      )}
      </fieldset>
    </DsSheet>
  );
}
