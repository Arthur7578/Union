// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import type { GuestWithRsvp } from "@/lib/data";

const data = vi.hoisted(() => ({
  fetchGuests: vi.fn(),
  markRemindersSent: vi.fn(),
  fetchDuplicateGroups: vi.fn(),
  fetchSeatingTables: vi.fn(),
}));
vi.mock("@/lib/data", () => data);

import { useGuestAttention, useGuests, useRsvpNudge } from "./useGuests";

const t = getDictionary("en");
const wedding = { partner_one: "Maya", partner_two: "Daniel", join_code: "JOIN42" };

function guest(id: string, patch: Partial<GuestWithRsvp> = {}): GuestWithRsvp {
  return {
    id,
    first_name: id,
    email: `${id}@x.test`,
    invite_token: `tok-${id}`,
    rsvps: null,
    groups: [],
    ...patch,
  } as unknown as GuestWithRsvp;
}

beforeEach(() => {
  vi.clearAllMocks();
  data.markRemindersSent.mockResolvedValue(undefined);
});

describe("useGuests", () => {
  it("loads the wedding's guests", async () => {
    data.fetchGuests.mockResolvedValue([guest("lea")]);
    const { result } = renderHook(() => useGuests("w1"));
    expect(result.current.guests).toBeNull();
    await waitFor(() => expect(result.current.guests).toHaveLength(1));
  });

  it("reloads on demand, after a change elsewhere", async () => {
    data.fetchGuests.mockResolvedValueOnce([guest("lea")]).mockResolvedValueOnce([guest("lea"), guest("ines")]);
    const { result } = renderHook(() => useGuests("w1"));
    await waitFor(() => expect(result.current.guests).toHaveLength(1));
    await act(() => result.current.reload());
    expect(result.current.guests).toHaveLength(2);
  });

  it("ignores an answer that arrives after the page was left", async () => {
    let resolve!: (g: GuestWithRsvp[]) => void;
    data.fetchGuests.mockReturnValue(new Promise((r) => (resolve = r)));
    data.fetchDuplicateGroups.mockReturnValue(new Promise(() => {}));
    data.fetchSeatingTables.mockResolvedValue([]);
    const list = renderHook(() => useGuests("w1"));
    const attention = renderHook(() => useGuestAttention("w1", []));
    list.unmount();
    attention.unmount();
    await act(async () => resolve([guest("lea")]));
    expect(list.result.current.guests).toBeNull();
    expect(attention.result.current.items).toBeNull();
  });

  it("waits for a wedding before loading anything", () => {
    const { result } = renderHook(() => useGuests(undefined));
    expect(result.current.guests).toBeNull();
    expect(data.fetchGuests).not.toHaveBeenCalled();
  });

  it("shows an empty list rather than spinning forever when loading fails", async () => {
    data.fetchGuests.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useGuests("w1"));
    await waitFor(() => expect(result.current.guests).toEqual([]));
  });
});

describe("useRsvpNudge (manual mode)", () => {
  const guests = [
    guest("ines"),
    guest("noe", { email: null }),
    guest("lea", { rsvps: { status: "attending" } as GuestWithRsvp["rsvps"] }),
  ];

  it("puts only the waiting guests who have an email in Bcc", () => {
    const reload = vi.fn();
    const { result } = renderHook(() => useRsvpNudge(wedding, guests, reload, t));
    expect(result.current.waitingWithEmail.map((g) => g.id)).toEqual(["ines"]);
    const mailto = decodeURIComponent(result.current.batches[0].mailto);
    expect(mailto).toMatch(/^mailto:\?bcc=ines@x\.test&subject=/);
    expect(mailto).not.toContain("lea@");
    expect(mailto).toContain("Maya & Daniel");
    // One guest: the email carries their own link.
    expect(mailto).toContain("/guest/tok-ines");
  });

  it("does not link a single guest's invitation when several are in Bcc", () => {
    const { result } = renderHook(() =>
      useRsvpNudge(wedding, [guest("ines"), guest("hugo")], vi.fn(), t),
    );
    expect(decodeURIComponent(result.current.batches[0].mailto)).not.toContain("/guest/tok-");
  });

  it("gives several guests in Bcc the group link, so each can still find their invitation", () => {
    const { result } = renderHook(() =>
      useRsvpNudge({ ...wedding, join_code: "ABC123" }, [guest("ines"), guest("hugo")], vi.fn(), t),
    );
    const mailto = decodeURIComponent(result.current.batches[0].mailto);
    expect(mailto).toContain("/join/ABC123");
    // Union sends no invitation email, so there is none to point back to.
    expect(mailto).not.toContain("inside the email we sent");
  });

  it("writes the group link into the French email too", () => {
    const { result } = renderHook(() =>
      useRsvpNudge({ ...wedding, join_code: "ABC123" }, [guest("ines"), guest("hugo")], vi.fn(), getDictionary("fr")),
    );
    expect(decodeURIComponent(result.current.batches[0].mailto)).toContain("/join/ABC123");
  });

  it("records nothing when the mail app opens, only when the couple confirms", async () => {
    const reload = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useRsvpNudge(wedding, guests, reload, t));

    act(() => result.current.onOpen());
    expect(result.current.opened).toEqual(["ines"]);
    expect(data.markRemindersSent).not.toHaveBeenCalled();

    await act(() => result.current.confirm());
    expect(data.markRemindersSent).toHaveBeenCalledWith(["ines"]);
    expect(reload).toHaveBeenCalled();
    expect(result.current.opened).toBeNull();
    expect(result.current.note).toBe("Noted: 1 guest nudged today.");
  });

  it("forgets the opened email when the couple says not now", () => {
    const { result } = renderHook(() => useRsvpNudge(wedding, guests, vi.fn(), t));
    act(() => result.current.onOpen());
    act(() => result.current.dismiss());
    expect(result.current.opened).toBeNull();
    expect(data.markRemindersSent).not.toHaveBeenCalled();
  });

  it("says why when noting the nudge fails, and keeps the email to try again", async () => {
    data.markRemindersSent.mockRejectedValue(new Error("Network down"));
    const { result } = renderHook(() => useRsvpNudge(wedding, guests, vi.fn(), t));
    act(() => result.current.onOpen());
    await act(() => result.current.confirm());
    expect(result.current.note).toBe("Network down");
    expect(result.current.opened).toEqual(["ines"]);
  });

  it("has no email to open when nobody waiting has an address", () => {
    const { result } = renderHook(() =>
      useRsvpNudge(wedding, [guest("noe", { email: null })], vi.fn(), t),
    );
    expect(result.current.batches).toEqual([]);
  });
});

describe("useRsvpNudge with a long list", () => {
  const many = Array.from({ length: 120 }, (_, i) => guest(`guest${i}`, { email: `prenom.nom${i}@gmail.com` }));

  it("splits it into several emails, each short enough for a mail app, losing nobody", () => {
    const { result } = renderHook(() => useRsvpNudge(wedding, many, vi.fn(), t));
    const { batches } = result.current;
    expect(batches.length).toBeGreaterThan(1);
    for (const b of batches) expect(b.mailto.length).toBeLessThanOrEqual(1900);
    expect(batches.flatMap((b) => b.ids)).toEqual(many.map((g) => g.id));
    // Every email still carries the group link.
    for (const b of batches) expect(decodeURIComponent(b.mailto)).toContain("/join/JOIN42");
  });

  it("notes everyone in every email the couple opened, once they say they sent them", async () => {
    const reload = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useRsvpNudge(wedding, many, reload, t));
    act(() => result.current.onOpen(0));
    act(() => result.current.onOpen(1));
    act(() => result.current.onOpen(1));
    const expected = [...result.current.batches[0].ids, ...result.current.batches[1].ids];
    expect(result.current.opened).toEqual(expected);
    await act(() => result.current.confirm());
    expect(data.markRemindersSent).toHaveBeenCalledWith(expected);
  });
});

describe("useGuestAttention", () => {
  it("combines the guests with the duplicate and seating checks", async () => {
    data.fetchDuplicateGroups.mockResolvedValue([[{}, {}]]);
    data.fetchSeatingTables.mockResolvedValue([{ id: "t1" }]);
    const guests = [guest("lea", { rsvps: { status: "attending" } as GuestWithRsvp["rsvps"] })];
    const { result } = renderHook(() => useGuestAttention("w1", guests));
    await waitFor(() => expect(result.current.items).not.toBeNull());
    expect(result.current.items!.map((i) => i.kind)).toEqual(["duplicates", "unseated"]);
    expect(result.current.duplicateGroups).toBe(1);
  });

  it("still shows the guest items when a side check fails", async () => {
    data.fetchDuplicateGroups.mockRejectedValue(new Error("rpc down"));
    data.fetchSeatingTables.mockRejectedValue(new Error("rpc down"));
    const { result } = renderHook(() => useGuestAttention("w1", [guest("ines")]));
    await waitFor(() => expect(result.current.items).not.toBeNull());
    expect(result.current.items!.map((i) => i.kind)).toEqual(["nudge"]);
  });
});
