"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  COUPLE_IDS, coupleLodgers, isCouple, seatPeople, stayCapacity, stayPlan, staySpots,
  type CoupleStay, type GuestRelationship, type RoomBlock, type StayBed, type StayRoom, type Wedding,
} from "@union/shared";
import {
  addRoomBlock, deleteRoomBlock, deleteStayRoom, fetchCoupleStays, fetchGuests, fetchRelationships, fetchRoomBlocks, fetchStayRooms, lodgeCouple, lodgeGuests,
  saveStayRooms, updateRoomBlock, type GuestWithRsvp, type RoomInput,
} from "@/lib/data";
import type { StaysDictionary } from "@/lib/i18n/dictionaries/stays.en";

/** Where people sleep: a place (and maybe a room, then a bed, in it), a bed
 *  they find themselves, or not settled. */
export type Where = { stay: string; room?: string | null; bed?: string | null } | "own" | "waiting";
export type StayFields = Pick<RoomBlock, "name" | "price_note" | "note" | "status" | "capacity_people">;

/** What the page holds: places, rooms, beds, and everyone who sleeps. */
type Data = {
  stays: RoomBlock[]; rooms: StayRoom[]; beds: StayBed[]; couple: Omit<CoupleStay, "id">[]; guests: GuestWithRsvp[]; relations: GuestRelationship[];
};
type Spot = Pick<CoupleStay, "room_block_id" | "stay_room_id" | "stay_bed_id">;

/** Everyone, once those that `gone` picks have left their place or room. */
const leaving = (d: Data, gone: (x: Spot) => boolean, left: Partial<Spot>) => ({
  guests: d.guests.map((g) => (gone(g) ? { ...g, ...left } : g)),
  couple: d.couple.map((c) => (gone(c) ? { ...c, ...left } : c)),
});

/** The wedding's places and who sleeps there, the couple included. A change is stored first, then
 *  shown; when it fails, nothing moves and the page says so. */
export function useStays(wedding: Pick<Wedding, "id" | "partner_one" | "partner_two"> | null, t: StaysDictionary) {
  const weddingId = wedding?.id;
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const say = useCallback((text: string) => setNotice({ text, id: Date.now() }), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = useCallback(async () => {
    if (!weddingId) return;
    try {
      const [stays, { rooms, beds }, couple, guests, relations] = await Promise.all([
        fetchRoomBlocks(weddingId), fetchStayRooms(weddingId), fetchCoupleStays(weddingId), fetchGuests(weddingId), fetchRelationships(weddingId),
      ]);
      setData({ stays, rooms, beds, couple, guests, relations });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [weddingId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading on arrival
    void load();
  }, [load]);

  const people = useMemo(() => seatPeople(data?.guests ?? [], data?.relations ?? [], [wedding?.partner_one, wedding?.partner_two]), [data, wedding?.partner_one, wedding?.partner_two]);
  const sleepers = useMemo(() => [...coupleLodgers(data?.couple ?? []).filter((c) => people.has(c.id)), ...(data?.guests ?? [])], [data, people]);
  const plan = useMemo(() => stayPlan(people, sleepers, (data?.stays ?? []).map((s) => s.id)), [people, sleepers, data]);
  const spots = useMemo(() => staySpots(sleepers, data?.rooms ?? [], data?.beds ?? []), [sleepers, data]);

  /** Runs a change; true when it was stored. */
  const change = async (run: () => Promise<void>) => {
    setBusy(true);
    try {
      await run();
      return true;
    } catch {
      say(t.saveFailed);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const lodge = (ids: readonly string[], where: Where, done: string) =>
    change(async () => {
      const at = typeof where === "object" ? where : null;
      const columns = {
        room_block_id: at?.stay ?? null, stay_room_id: at?.room ?? null, stay_bed_id: at?.bed ?? null, own_lodging: where === "own",
      };
      const partners = COUPLE_IDS.flatMap((id, i) => (ids.includes(id) ? [{ wedding_id: weddingId!, partner: i + 1, ...columns }] : []));
      try {
        if (partners.length) await lodgeCouple(partners);
        await lodgeGuests(ids.filter((id) => !isCouple(id)), columns);
      } catch (error) {
        // A long list goes in batches: show what was stored before it failed.
        await load();
        throw error;
      }
      setData((d) => d && {
        ...d,
        couple: [...d.couple.filter((c) => !partners.some((p) => p.partner === c.partner)), ...partners],
        guests: d.guests.map((g) => (ids.includes(g.id) ? { ...g, ...columns } : g)),
      });
      say(done);
    });

  const save = (id: string, fields: Partial<StayFields>) =>
    change(async () => {
      const stay = await updateRoomBlock(id, fields);
      setData((d) => d && { ...d, stays: d.stays.map((s) => (s.id === id ? stay : s)) });
      say(t.form.saved);
    });

  const add = async (fields: StayFields) => {
    let created: RoomBlock | null = null;
    await change(async () => {
      const stay = await addRoomBlock({ wedding_id: weddingId!, ...fields });
      created = stay;
      setData((d) => d && { ...d, stays: [...d.stays, stay] });
    });
    return created as RoomBlock | null;
  };

  const remove = (stay: RoomBlock) =>
    change(async () => {
      await deleteRoomBlock(stay.id);
      setData((d) => d && {
        ...d,
        stays: d.stays.filter((s) => s.id !== stay.id),
        rooms: d.rooms.filter((r) => r.room_block_id !== stay.id),
        ...leaving(d, (x) => x.room_block_id === stay.id, { room_block_id: null, stay_room_id: null, stay_bed_id: null }),
      });
      say(t.removed(stay.name));
    });

  /** Adds or changes rooms of a place, each with all its beds. */
  const saveRooms = (stayId: string, inputs: RoomInput[], done: string) =>
    change(async () => {
      await saveStayRooms(stayId, inputs);
      const ids = new Set(inputs.map((r) => r.id));
      const now = new Date().toISOString();
      const common = { wedding_id: weddingId!, created_at: now };
      const beds = inputs.flatMap((r) => r.beds.map((b, i) => ({ ...common, ...b, room_id: r.id, sort_order: i + 1 })));
      const rooms = inputs.map(({ id, name, note, sort_order }) => ({ ...common, id, name, note, sort_order, room_block_id: stayId }));
      setData((d) => d && {
        ...d,
        rooms: [...d.rooms.filter((r) => !ids.has(r.id)), ...rooms].sort((a, b) => a.sort_order - b.sort_order),
        beds: [...d.beds.filter((b) => !ids.has(b.room_id)), ...beds],
      });
      say(done);
    });

  const removeRoom = (room: StayRoom) =>
    change(async () => {
      await deleteStayRoom(room.id);
      setData((d) => d && {
        ...d,
        rooms: d.rooms.filter((r) => r.id !== room.id),
        beds: d.beds.filter((b) => b.room_id !== room.id),
        ...leaving(d, (x) => x.stay_room_id === room.id, { stay_room_id: null, stay_bed_id: null }),
      });
      say(t.removed(room.name));
    });

  const roomsOf = (stayId: string) => (data?.rooms ?? []).filter((r) => r.room_block_id === stayId);
  const bedsOf = (roomId: string) => (data?.beds ?? []).filter((b) => b.room_id === roomId);
  const capacityOf = (stay: RoomBlock) => stayCapacity(stay.capacity_people, roomsOf(stay.id), data?.beds ?? []);

  return { ready: !!data, failed, load, stays: data?.stays ?? [], people, plan, spots, notice, busy, lodge, save, add, remove, saveRooms, removeRoom, roomsOf, bedsOf, capacityOf, t };
}
export type Stays = ReturnType<typeof useStays>;
