// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { vacate } from "@union/shared";

const api = vi.hoisted(() => {
  class SeatingPlanChangedError extends Error {}
  return {
    SeatingPlanChangedError,
    fetchGuests: vi.fn(), fetchSeatingPlan: vi.fn(), saveSeatingPlan: vi.fn(), saveSeatingCounts: vi.fn(), updateGuest: vi.fn(), addGuestToGroup: vi.fn(), removeGuestFromGroup: vi.fn(), fetchRsvpAnswersByGuest: vi.fn(),
  };
});
vi.mock("@/lib/data", () => api);
import { useSeatingPlan } from "./useSeatingPlan";

const wedding = { id: "w", partner_one: "Maya", partner_two: "Daniel" };
const text = { conflict: "conflict", groupFailed: "group failed", countsFailed: "counts failed" };
const guest = (id: string, seat: number | null) => ({ id, first_name: id, seating_table_id: "t", seat_index: seat, seat_locked: false, rsvps: { status: "attending" } });
const plan = (revision: number) => ({
  tables: [{ id: "t", name: "T", capacity: 4, shape: "round", is_head: false, x_pct: 50, y_pct: 50 }],
  couple: [], wishes: [], elements: [], relations: [], revision, maxPerTable: 8, counts: { maybe: false, pending: false },
});
const free = (id: string) => (p: { tables: Parameters<typeof vacate>[0] }) => ({ tables: vacate(p.tables, [id]) });

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchGuests.mockResolvedValue([guest("ana", 0), guest("ben", 1)]);
  api.fetchSeatingPlan.mockResolvedValue(plan(3));
  api.fetchRsvpAnswersByGuest.mockResolvedValue(new Map());
  api.saveSeatingPlan.mockImplementation(async (_w: string, revision: number) => revision + 1);
});
const open = async () => {
  const hook = renderHook(() => useSeatingPlan(wedding, text));
  await waitFor(() => expect(hook.result.current.state).not.toBeNull());
  return hook;
};

describe("useSeatingPlan", () => {
  it("stores a change and its undo, each on the latest revision", async () => {
    const { result } = await open();
    expect(api.saveSeatingPlan).not.toHaveBeenCalled();
    act(() => result.current.changePlan(free("ana"), "freed"));
    expect(result.current.notice).toMatchObject({ text: "freed", undo: true });
    await waitFor(() => expect(api.saveSeatingPlan).toHaveBeenCalledTimes(1));
    expect(api.saveSeatingPlan.mock.calls[0]).toMatchObject(["w", 3, { guests: [{ id: "ana", table: null, seat: null }] }]);

    act(() => result.current.undo());
    await waitFor(() => expect(api.saveSeatingPlan).toHaveBeenCalledTimes(2));
    expect(api.saveSeatingPlan.mock.calls[1]).toMatchObject(["w", 4, { guests: [{ id: "ana", table: "t", seat: 0 }] }]);
  });

  it("sends changes made close together as one", async () => {
    const { result } = await open();
    act(() => result.current.changePlan(free("ana")));
    act(() => result.current.changePlan(free("ben")));
    await waitFor(() => expect(api.saveSeatingPlan).toHaveBeenCalled());
    expect(api.saveSeatingPlan).toHaveBeenCalledTimes(1);
    expect(api.saveSeatingPlan.mock.calls[0][2].guests).toHaveLength(2);
  });

  it("stores a pending change when leaving at once", async () => {
    const { result, unmount } = await open();
    act(() => result.current.changePlan(free("ana")));
    unmount();
    expect(api.saveSeatingPlan).toHaveBeenCalledTimes(1);
  });

  it("shows the other person's version when they saved first", async () => {
    const { result } = await open();
    api.saveSeatingPlan.mockRejectedValueOnce(new api.SeatingPlanChangedError());
    api.fetchSeatingPlan.mockResolvedValue(plan(9));
    act(() => result.current.changePlan(free("ana"), "freed"));
    await waitFor(() => expect(result.current.notice).toMatchObject({ text: "conflict", undo: false }));
    expect(result.current.state!.plan.tables[0].seats[0]).toBe("ana");
    act(() => result.current.changePlan(free("ben")));
    await waitFor(() => expect(api.saveSeatingPlan).toHaveBeenCalledTimes(2));
    expect(api.saveSeatingPlan.mock.calls[1][1]).toBe(9);
  });

  it("keeps the change on screen when saving fails, and retries", async () => {
    const { result } = await open();
    api.saveSeatingPlan.mockRejectedValueOnce(new Error("offline"));
    act(() => result.current.changePlan(free("ana")));
    await waitFor(() => expect(result.current.saveFailed).toBe(true));
    expect(result.current.state!.plan.tables[0].seats[0]).toBeNull();
    act(() => result.current.retrySave());
    await waitFor(() => expect(result.current.saveFailed).toBe(false));
  });

  it("says when loading fails, and loads again", async () => {
    api.fetchSeatingPlan.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useSeatingPlan(wedding, text));
    await waitFor(() => expect(result.current.failed).toBe(true));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.failed).toBe(false));
    expect(result.current.state).not.toBeNull();
  });

  it("saves a group on each guest, and puts it back when that fails", async () => {
    const { result } = await open();
    api.updateGuest.mockResolvedValue({});
    await act(() => result.current.updatePeople(["ana", "ben"], { guest_group: "Work" }, "done"));
    expect(api.updateGuest.mock.calls).toEqual([["ana", { guest_group: "Work" }], ["ben", { guest_group: "Work" }]]);
    expect(result.current.people.get("ana")!.group).toBe("Work");

    api.updateGuest.mockRejectedValue(new Error("no"));
    await act(() => result.current.updatePeople(["ana"], { role: "Witness" }, "done"));
    expect(result.current.notice!.text).toBe("group failed");
    expect(result.current.people.get("ana")!.role).toBeNull();
  });

  it("puts someone in a second group, and takes them out", async () => {
    const [family, work] = [{ id: "g-f", name: "Family" }, { id: "g-w", name: "Work" }];
    const guests = (...own: (typeof work)[]) => [
      { id: "ana", first_name: "Ana", guest_group: "Family", groups: own }, { id: "ben", first_name: "Ben", guest_group: "Work", groups: [work] },
    ];
    api.fetchGuests.mockResolvedValue(guests(family));
    const { result } = await open();
    api.fetchGuests.mockResolvedValue(guests(family, work));
    await act(() => result.current.toggleGroup("ana", "Work", "saved"));
    expect(api.addGuestToGroup).toHaveBeenCalledWith("ana", work);
    expect(result.current.people.get("ana")!.groups).toEqual(["Family", "Work"]);

    await act(() => result.current.toggleGroup("ana", "Work", "saved"));
    expect(api.removeGuestFromGroup).toHaveBeenCalledWith("ana", work);
    api.addGuestToGroup.mockRejectedValueOnce(new Error("no"));
    api.fetchGuests.mockResolvedValue(guests(family));
    await act(() => result.current.toggleGroup("ana", "Work", "saved"));
    await act(() => result.current.toggleGroup("ana", "Work", "saved"));
    expect(result.current.notice!.text).toBe("group failed");
  });

  it("counts open replies when asked, and puts the rule back when it is not stored", async () => {
    api.fetchGuests.mockResolvedValue([{ id: "zed", first_name: "Zed", groups: [] }]);
    const { result } = await open();
    expect(result.current.people.get("zed")!.counted).toBe(false);
    await act(() => result.current.setCounts({ maybe: false, pending: true }));
    expect(api.saveSeatingCounts).toHaveBeenCalledWith(wedding.id, { maybe: false, pending: true });
    expect(result.current.people.get("zed")!.counted).toBe(true);
    // A setting, not a change to the plan.
    expect(api.saveSeatingPlan).not.toHaveBeenCalled();

    api.saveSeatingCounts.mockRejectedValueOnce(new Error("offline"));
    await act(() => result.current.setCounts({ maybe: false, pending: false }));
    expect(result.current.people.get("zed")!.counted).toBe(true);
    expect(result.current.notice!.text).toBe("counts failed");
  });
});
