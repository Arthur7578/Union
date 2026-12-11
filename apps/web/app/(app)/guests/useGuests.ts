"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { guestAttention, guestLinkUrl, type Wedding } from "@union/shared";
import {
  fetchDuplicateGroups,
  fetchGuests,
  fetchSeatingTables,
  markRemindersSent,
  type GuestWithRsvp,
} from "@/lib/data";
import { nudgeBatches } from "@/lib/nudgeMail";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

/** The wedding's guests with their RSVP, `null` while loading. */
export function useGuests(weddingId: string | undefined) {
  const [guests, setGuests] = useState<GuestWithRsvp[] | null>(null);

  useEffect(() => {
    if (!weddingId) return;
    let ok = true;
    fetchGuests(weddingId)
      .then((g) => ok && setGuests(g))
      .catch(() => ok && setGuests([]));
    return () => {
      ok = false;
    };
  }, [weddingId]);

  const reload = useCallback(async () => {
    if (!weddingId) return;
    setGuests(await fetchGuests(weddingId));
  }, [weddingId]);

  return { guests, reload };
}

/**
 * The "nudge everyone still waiting" action, in manual mode (see
 * lib/reminders.ts): it builds the email for the couple's own mail app,
 * with every waiting guest who has an email in Bcc. Opening the mail app
 * records nothing, since Union can't know the email was sent; the couple
 * can then note those guests as nudged, or not.
 */
export function useRsvpNudge(
  wedding: Pick<Wedding, "partner_one" | "partner_two" | "join_code"> | null,
  guests: GuestWithRsvp[] | null,
  reload: () => Promise<void>,
  t: Dictionary,
) {
  /** Guests in the email the couple just opened, waiting to be noted. */
  const [opened, setOpened] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const waitingWithEmail = useMemo(
    () =>
      (guests ?? []).filter((g) => (g.rsvps?.status ?? "pending") === "pending" && !!g.email),
    [guests],
  );

  /** One mailto per batch of guests, so no link is too long for a mail app
   *  (lib/nudgeMail.ts); a short list is one email. */
  const batches = useMemo(() => {
    if (!wedding || waitingWithEmail.length === 0) return [];
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const partners =
      [wedding.partner_one, wedding.partner_two].filter(Boolean).join(" & ") || t.guests.theCouple;
    const subject = t.guests.emailSubject(partners);
    const linksLine =
      waitingWithEmail.length === 1
        ? t.guests.emailBody.singleLink(guestLinkUrl(origin, waitingWithEmail[0].invite_token))
        : // Bcc can't carry one link per guest, and Union sends no invitation
          // email to point back to: the group link lets each find their own.
          t.guests.emailBody.multipleLinks(`${origin}/join/${wedding.join_code}`);
    const body = `${t.guests.emailBody.hello}\n\n${t.guests.emailBody.lead}${linksLine}\n${t.guests.emailBody.thanks}\n${partners}`;
    return nudgeBatches(
      waitingWithEmail.map((g) => ({ id: g.id, email: g.email! })),
      subject,
      body,
    ).map((b) => ({ ids: b.guests.map((g) => g.id), mailto: b.mailto }));
  }, [wedding, waitingWithEmail, t]);

  /** A batch's email is opening: remember who was in it, record nothing yet.
   *  Several batches add up until the couple notes them. */
  const onOpen = (batch = 0) => {
    setNote(null);
    const ids = batches[batch]?.ids ?? [];
    setOpened((prev) => [...new Set([...(prev ?? []), ...ids])]);
  };

  /** The couple says it went out: note those guests as nudged today. */
  const confirm = async () => {
    if (!opened) return;
    setBusy(true);
    try {
      await markRemindersSent(opened);
      await reload();
      setNote(t.guests.hub.nudgeNoted(opened.length));
      setOpened(null);
    } catch (err) {
      setNote(err instanceof Error ? err.message : t.guests.reminderFail);
    } finally {
      setBusy(false);
    }
  };

  const dismiss = () => setOpened(null);

  return { waitingWithEmail, batches, opened, onOpen, confirm, dismiss, busy, note };
}

/**
 * What needs the couple on their guests (see guestAttention in
 * packages/shared), with the two side checks it needs: possible duplicates
 * and whether a seating plan exists. Shown in Today's "Needs you"; the
 * Guests list uses the duplicates count for its banner. `null` while loading.
 */
export function useGuestAttention(weddingId: string | undefined, guests: GuestWithRsvp[] | null) {
  const [context, setContext] = useState<{ duplicateGroups: number; seatingTables: number } | null>(
    null,
  );

  useEffect(() => {
    if (!weddingId) return;
    let ok = true;
    // A side check each: if one fails, the rest still shows.
    Promise.all([
      fetchDuplicateGroups(weddingId).then((g) => g.length, () => 0),
      fetchSeatingTables(weddingId).then((s) => s.length, () => 0),
    ]).then(([duplicateGroups, seatingTables]) => ok && setContext({ duplicateGroups, seatingTables }));
    return () => {
      ok = false;
    };
  }, [weddingId]);

  const items = useMemo(
    () => (guests && context ? guestAttention(guests, context) : null),
    [guests, context],
  );
  return { items, duplicateGroups: context?.duplicateGroups ?? 0 };
}
