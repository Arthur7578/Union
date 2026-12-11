"use client";

import { useCallback, useEffect, useState } from "react";
import type { GuestGroup, RoomBlock, SeatingTable } from "@union/shared";
import {
  addGuestGroup,
  fetchGuest,
  fetchGuestFormAnswers,
  fetchGuestGroups,
  fetchGuestLinks,
  fetchGuests,
  fetchRoomBlocks,
  fetchSeatingTables,
  type GuestFormAnswers,
  type GuestLink,
  type GuestWithRsvp,
} from "@/lib/data";
import type { GroupChip } from "@/components/GroupPicker";

/**
 * Everything the guest record page reads: the guest (undefined while
 * loading, null when not found), who they're linked to, the rest of the
 * list (to link to), the wedding's groups, rooms and tables, and what they
 * answered in forms. Each section of the page gets what it needs from here
 * and asks for a reload after a write.
 */
export function useGuestRecord(weddingId: string | undefined, id: string | undefined) {
  const [guest, setGuest] = useState<GuestWithRsvp | null | undefined>(undefined);
  const [links, setLinks] = useState<GuestLink[]>([]);
  const [linksFailed, setLinksFailed] = useState(false);
  const [otherGuests, setOtherGuests] = useState<GuestWithRsvp[]>([]);
  const [allGroups, setAllGroups] = useState<GuestGroup[]>([]);
  const [rooms, setRooms] = useState<RoomBlock[]>([]);
  const [tables, setTables] = useState<SeatingTable[]>([]);
  // Keyed by guest: a route change reuses this hook, and answers loaded for
  // the previous guest must read as not loaded yet.
  const [answers, setAnswers] = useState<{ guestId: string; rows: GuestFormAnswers[]; failed: boolean } | null>(null);

  useEffect(() => {
    if (!id) return;
    let ok = true;
    fetchGuest(id).then(
      (g) => ok && setGuest(g),
      () => ok && setGuest(null),
    );
    fetchGuestLinks(id).then(
      (l) => {
        if (!ok) return;
        setLinks(l);
        setLinksFailed(false);
      },
      () => ok && setLinksFailed(true),
    );
    return () => {
      ok = false;
    };
  }, [id]);

  // Relatives this guest answers for: an outgoing link is the direction the
  // RSVP and per-person forms let them reply in.
  const dependents = links.filter((l) => l.direction === "outgoing");
  // Joined, so a reload of the same household doesn't refetch the answers.
  const dependentIds = dependents.map((l) => l.guest.id).join(",");

  useEffect(() => {
    if (!weddingId || !id) return;
    let ok = true;
    fetchGuestFormAnswers(weddingId, id, dependentIds ? dependentIds.split(",") : []).then(
      (rows) => ok && setAnswers({ guestId: id, rows, failed: false }),
      () => ok && setAnswers({ guestId: id, rows: [], failed: true }),
    );
    return () => {
      ok = false;
    };
  }, [weddingId, id, dependentIds]);

  useEffect(() => {
    if (!weddingId) return;
    let ok = true;
    Promise.all([
      fetchGuestGroups(weddingId),
      fetchRoomBlocks(weddingId),
      fetchSeatingTables(weddingId),
      fetchGuests(weddingId),
    ]).then(
      ([gs, rb, st, all]) => {
        if (!ok) return;
        setAllGroups(gs);
        setRooms(rb);
        setTables(st);
        setOtherGuests(all.filter((x) => x.id !== id));
      },
      () => {},
    );
    return () => {
      ok = false;
    };
  }, [weddingId, id]);

  /** Reloads the guest and hands back the fresh record. */
  const reloadGuest = useCallback(async (): Promise<GuestWithRsvp | null> => {
    if (!id) return null;
    const fresh = await fetchGuest(id);
    if (fresh) setGuest(fresh);
    return fresh;
  }, [id]);

  const reloadLinks = useCallback(async () => {
    if (!id) return;
    setLinks(await fetchGuestLinks(id));
    setLinksFailed(false);
  }, [id]);

  const reloadOthers = useCallback(async () => {
    if (!weddingId) return;
    const all = await fetchGuests(weddingId);
    setOtherGuests(all.filter((x) => x.id !== id));
  }, [weddingId, id]);

  const createGroup = useCallback(
    async (name: string): Promise<GroupChip> => {
      if (!weddingId) throw new Error("No wedding loaded");
      const created = await addGuestGroup({ wedding_id: weddingId, name });
      setAllGroups((prev) => [...prev, created]);
      return { id: created.id, name: created.name, color: created.color };
    },
    [weddingId],
  );

  const current = answers?.guestId === id ? answers : null;

  return {
    guest,
    setGuest,
    reloadGuest,
    links,
    linksFailed,
    reloadLinks,
    dependents,
    otherGuests,
    reloadOthers,
    allGroups,
    createGroup,
    rooms,
    tables,
    /** null while loading for this guest. */
    formAnswers: current?.rows ?? null,
    formAnswersFailed: current?.failed ?? false,
  };
}

export type GuestRecord = ReturnType<typeof useGuestRecord>;
