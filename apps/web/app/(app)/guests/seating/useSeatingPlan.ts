"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  guestDiets, planChange, planFromRows, seatPeople, storedFromPlan, storedFromRows,
  type GuestRelationship, type SeatCounts, type SeatLot, type SeatingPlan, type StoredSeating, type Wedding,
} from "@union/shared";
import type { tieColumns } from "@/components/CoupleTieField";
import {
  SeatingPlanChangedError, fetchGuests, fetchRsvpAnswersByGuest, fetchSeatingPlan, saveSeatingCounts, saveSeatingPlan, updateGuest,
  addGuestToGroup, removeGuestFromGroup,
  type GuestWithRsvp,
} from "@/lib/data";

/** The plan, and what the guide is preparing (never stored, but undone with it). */
export type SeatingState = {
  plan: SeatingPlan;
  /** The guide's groups of people, with the key of what they were built from. */
  lots: SeatLot[] | null;
  lotsKey: string;
  released: string[];
  mix: boolean;
  /** The couple's table was made by the guide in this visit: it may rearrange it. */
  autoHead: boolean;
};
type Notice = { text: string; undo: boolean; id: number };

/**
 * The seating plan of a wedding: loaded once, changed in memory, and stored in
 * one transaction a moment after each change (`save_seating_plan`). One step
 * of undo. If someone else saved in between, their version wins and is shown.
 */
export function useSeatingPlan(
  wedding: Pick<Wedding, "id" | "partner_one" | "partner_two"> | null,
  text: { conflict: string; groupFailed: string; countsFailed: string },
) {
  const weddingId = wedding?.id;
  const [guests, setGuests] = useState<GuestWithRsvp[]>([]);
  const [relations, setRelations] = useState<GuestRelationship[]>([]);
  const [counts, showCounts] = useState<SeatCounts>({ maybe: false, pending: false });
  const [answers, setAnswers] = useState<Map<string, Record<string, string | string[]>>>(new Map());
  const [state, setState] = useState<SeatingState | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const before = useRef<SeatingState | null>(null);
  const latest = useRef<SeatingPlan | null>(null);
  const saved = useRef<{ plan: SeatingPlan; stored: StoredSeating; revision: number } | null>(null);
  const saving = useRef(false);

  const say = useCallback((message: string, undo = false) => setNotice({ text: message, undo, id: Date.now() }), []);
  const hush = useCallback(() => setNotice(null), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = useCallback(async () => {
    if (!weddingId) return;
    const [people, rows] = await Promise.all([fetchGuests(weddingId), fetchSeatingPlan(weddingId)]);
    const all = { ...rows, guests: people };
    const plan = planFromRows(all);
    saved.current = { plan, stored: storedFromRows(all), revision: rows.revision };
    latest.current = plan;
    before.current = null;
    setGuests(people);
    setRelations(rows.relations);
    showCounts(rows.counts);
    setState({ plan, lots: null, lotsKey: "", released: [], mix: false, autoHead: false });
    setFailed(false);
    setSaveFailed(false);
  }, [weddingId]);

  useEffect(() => {
    let ok = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading on arrival
    load().catch(() => ok && setFailed(true));
    // Diets only add a detail to a chair: without them the plan still works.
    if (weddingId) fetchRsvpAnswersByGuest(weddingId).then((a) => ok && setAnswers(a), () => {});
    return () => {
      ok = false;
    };
  }, [load, weddingId]);

  const flush = useCallback(async () => {
    if (!weddingId || saving.current) return;
    saving.current = true;
    try {
      while (saved.current && latest.current && latest.current !== saved.current.plan) {
        const plan = latest.current;
        const revision = await saveSeatingPlan(weddingId, saved.current.revision, planChange(saved.current.stored, plan));
        saved.current = { plan, stored: storedFromPlan(plan), revision };
      }
      setSaveFailed(false);
    } catch (error) {
      if (error instanceof SeatingPlanChangedError) {
        await load().catch(() => setFailed(true));
        say(text.conflict);
      } else setSaveFailed(true);
    } finally {
      saving.current = false;
    }
  }, [weddingId, load, say, text.conflict]);

  // Store a moment after the last change, and at once when leaving.
  const plan = state?.plan;
  useEffect(() => {
    if (!plan || plan === saved.current?.plan) return;
    latest.current = plan;
    const timer = setTimeout(() => void flush(), 350);
    return () => clearTimeout(timer);
  }, [plan, flush]);
  useEffect(() => {
    const leave = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      void flush();
    };
  }, [flush]);

  const people = useMemo(
    () => seatPeople(guests, relations, [wedding?.partner_one, wedding?.partner_two], counts),
    [guests, relations, wedding?.partner_one, wedding?.partner_two, counts],
  );
  const diets = useMemo(() => guestDiets(guests, answers), [guests, answers]);

  /** One change. With a message it can be undone; without, it is part of what
   *  the screen already shows (a stepper, a toggle). */
  const change = useCallback(
    (fn: (s: SeatingState) => Partial<SeatingState>, message?: string) => {
      if (!state) return;
      const next = { ...state, ...fn(state) };
      before.current = message ? state : before.current;
      setState(next);
      if (message) say(message, true);
      else hush();
    },
    [state, say, hush],
  );
  const changePlan = useCallback(
    (fn: (p: SeatingPlan) => Partial<SeatingPlan>, message?: string) =>
      change((s) => ({ plan: { ...s.plan, ...fn(s.plan) } }), message),
    [change],
  );
  const undo = useCallback(() => {
    if (before.current) setState(before.current);
    before.current = null;
    hush();
  }, [hush]);

  /** Whose reply counts: shown at once, put back if it cannot be stored. */
  const setCounts = useCallback(
    async (next: SeatCounts) => {
      if (!weddingId) return;
      showCounts(next);
      try {
        await saveSeatingCounts(weddingId, next);
      } catch {
        showCounts(counts);
        say(text.countsFailed);
      }
    },
    [weddingId, counts, say, text.countsFailed],
  );

  /** Groups, ties and roles live on the guests' records, not in the plan. */
  const updatePeople = useCallback(
    async (ids: readonly string[], patch: { guest_group: string } | { role: string | null } | ({ role: string | null } & ReturnType<typeof tieColumns>), message: string) => {
      const old = guests;
      setGuests((gs) => gs.map((g) => (ids.includes(g.id) ? { ...g, ...patch } : g)));
      try {
        // One by one: the first creates the group if it is new.
        for (const id of ids) await updateGuest(id, patch);
        say(message);
      } catch {
        setGuests(old);
        say(text.groupFailed);
        // Some may have been saved before the failure.
        if (weddingId) fetchGuests(weddingId).then(setGuests, () => {});
      }
    },
    [guests, say, text.groupFailed, weddingId],
  );

  /** Puts someone in a group, or takes them out: they can be in several. */
  const toggleGroup = useCallback(
    async (id: string, name: string, message: string) => {
      if (!weddingId) return;
      const find = (list: typeof guests) => list.flatMap((g) => g.groups).find((g) => g.name === name);
      try {
        // A group just made in the guide is only known to the database yet.
        const known = find(guests) ? guests : await fetchGuests(weddingId);
        const group = find(known);
        if (!group) throw new Error(`No group ${name}`);
        const on = known.find((g) => g.id === id)?.groups.some((g) => g.name === name);
        if (on) await removeGuestFromGroup(id, group);
        else await addGuestToGroup(id, group);
        say(message);
      } catch {
        say(text.groupFailed);
      }
      await fetchGuests(weddingId).then(setGuests, () => {});
    },
    [guests, say, text.groupFailed, weddingId],
  );

  return {
    state, people, diets, failed, saveFailed, notice,
    reload: () => void load().catch(() => setFailed(true)),
    retrySave: () => void flush(),
    change, changePlan, undo, say, updatePeople, toggleGroup, counts, setCounts,
  };
}
