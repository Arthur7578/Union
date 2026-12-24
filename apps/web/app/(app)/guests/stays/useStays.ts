"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { seatPeople, stayPlan, type GuestRelationship, type RoomBlock } from "@union/shared";
import {
  addRoomBlock, deleteRoomBlock, fetchGuests, fetchRelationships, fetchRoomBlocks, lodgeGuests, updateRoomBlock,
  type GuestWithRsvp,
} from "@/lib/data";
import type { StaysDictionary } from "@/lib/i18n/dictionaries/stays.en";

/** Where people sleep: a place's id, a bed they find themselves, or not settled. */
export type Where = { stay: string } | "own" | "waiting";
export type StayFields = Pick<RoomBlock, "name" | "price_note" | "note" | "status" | "capacity_people">;

/** The wedding's places and who sleeps there. A change is stored first, then
 *  shown; when it fails, nothing moves and the page says so. */
export function useStays(weddingId: string | undefined, t: StaysDictionary) {
  const [data, setData] = useState<{ stays: RoomBlock[]; guests: GuestWithRsvp[]; relations: GuestRelationship[] } | null>(null);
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
      const [stays, guests, relations] = await Promise.all([
        fetchRoomBlocks(weddingId), fetchGuests(weddingId), fetchRelationships(weddingId),
      ]);
      setData({ stays, guests, relations });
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
      const columns = { room_block_id: typeof where === "object" ? where.stay : null, own_lodging: where === "own" };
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
        guests: d.guests.map((g) => (g.room_block_id === stay.id ? { ...g, room_block_id: null } : g)),
      });
      say(t.removed(stay.name));
    });

  return { ready: !!data, failed, load, stays: data?.stays ?? [], people, plan, notice, busy, lodge, save, add, remove, t };
}
export type Stays = ReturnType<typeof useStays>;
