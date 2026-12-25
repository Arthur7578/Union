"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { seatPeople, stayCapacity, stayPlan, staySpots, type GuestRelationship, type RoomBlock, type StayBed, type StayRoom } from "@union/shared";
import {
  addRoomBlock, deleteRoomBlock, deleteStayRoom, fetchGuests, fetchRelationships, fetchRoomBlocks, fetchStayRooms, lodgeGuests,
  saveStayRooms, updateRoomBlock, type GuestWithRsvp, type RoomInput,
} from "@/lib/data";
import type { StaysDictionary } from "@/lib/i18n/dictionaries/stays.en";

/** Where people sleep: a place (and maybe a room, then a bed, in it), a bed
 *  they find themselves, or not settled. */
export type Where = { stay: string; room?: string | null; bed?: string | null } | "own" | "waiting";
export type StayFields = Pick<RoomBlock, "name" | "price_note" | "note" | "status" | "capacity_people">;

/** The wedding's places and who sleeps there. A change is stored first, then
 *  shown; when it fails, nothing moves and the page says so. */
export function useStays(weddingId: string | undefined, t: StaysDictionary) {
  const [data, setData] = useState<{ stays: RoomBlock[]; rooms: StayRoom[]; beds: StayBed[]; guests: GuestWithRsvp[]; relations: GuestRelationship[] } | null>(null);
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
      const [stays, { rooms, beds }, guests, relations] = await Promise.all([
        fetchRoomBlocks(weddingId), fetchStayRooms(weddingId), fetchGuests(weddingId), fetchRelationships(weddingId),
      ]);
      setData({ stays, rooms, beds, guests, relations });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [weddingId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading on arrival
    void load();
  }, [load]);

  const people = useMemo(() => seatPeople(data?.guests ?? [], data?.relations ?? [], [null, null]), [data]);
  const plan = useMemo(() => stayPlan(people, data?.guests ?? [], (data?.stays ?? []).map((s) => s.id)), [people, data]);
  const spots = useMemo(() => staySpots(data?.guests ?? [], data?.rooms ?? [], data?.beds ?? []), [data]);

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
      try {
        await lodgeGuests(ids, columns);
      } catch (error) {
        // A long list goes in batches: show what was stored before it failed.
        await load();
        throw error;
      }
      setData((d) => d && { ...d, guests: d.guests.map((g) => (ids.includes(g.id) ? { ...g, ...columns } : g)) });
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
        guests: d.guests.map((g) => (g.room_block_id === stay.id ? { ...g, room_block_id: null, stay_room_id: null, stay_bed_id: null } : g)),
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
        guests: d.guests.map((g) => (g.stay_room_id === room.id ? { ...g, stay_room_id: null, stay_bed_id: null } : g)),
      });
      say(t.removed(room.name));
    });

  const roomsOf = (stayId: string) => (data?.rooms ?? []).filter((r) => r.room_block_id === stayId);
  const bedsOf = (roomId: string) => (data?.beds ?? []).filter((b) => b.room_id === roomId);
  const capacityOf = (stay: RoomBlock) => stayCapacity(stay.capacity_people, roomsOf(stay.id), data?.beds ?? []);

  return { ready: !!data, failed, load, stays: data?.stays ?? [], people, plan, spots, notice, busy, lodge, save, add, remove, saveRooms, removeRoom, roomsOf, bedsOf, capacityOf, t };
}
export type Stays = ReturnType<typeof useStays>;
