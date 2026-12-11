// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({
  addGuestGroup: vi.fn(),
  fetchGuest: vi.fn(),
  fetchGuestFormAnswers: vi.fn(),
  fetchGuestGroups: vi.fn(),
  fetchGuestLinks: vi.fn(),
  fetchGuests: vi.fn(),
  fetchRoomBlocks: vi.fn(),
  fetchSeatingTables: vi.fn(),
}));
vi.mock("@/lib/data", () => data);

import { useGuestRecord } from "./useGuestRecord";

const lea = { id: "lea", first_name: "Lea" };
const tom = { id: "tom", first_name: "Tom" };

beforeEach(() => {
  vi.clearAllMocks();
  data.fetchGuest.mockResolvedValue(lea);
  data.fetchGuestLinks.mockResolvedValue([]);
  data.fetchGuestFormAnswers.mockResolvedValue([]);
  data.fetchGuestGroups.mockResolvedValue([{ id: "g1", name: "Family" }]);
  data.fetchRoomBlocks.mockResolvedValue([]);
  data.fetchSeatingTables.mockResolvedValue([{ id: "t1", name: "Table 1" }]);
  data.fetchGuests.mockResolvedValue([lea, tom]);
});

describe("useGuestRecord", () => {
  it("loads the guest, the wedding's groups and tables, and the other guests to link to", async () => {
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    expect(result.current.guest).toBeUndefined();
    await waitFor(() => expect(result.current.guest).toEqual(lea));
    await waitFor(() => expect(result.current.otherGuests).toEqual([tom]));
    expect(result.current.allGroups).toHaveLength(1);
    expect(result.current.tables).toHaveLength(1);
  });

  it("says a guest is not found rather than loading forever", async () => {
    data.fetchGuest.mockRejectedValue(new Error("gone"));
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    await waitFor(() => expect(result.current.guest).toBeNull());
  });

  it("asks for the answers of the relatives the guest answers for", async () => {
    data.fetchGuestLinks.mockResolvedValue([
      { direction: "outgoing", kind: "parent_of", guest: tom },
      { direction: "incoming", kind: "parent_of", guest: { id: "mum" } },
    ]);
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    await waitFor(() => expect(result.current.dependents).toHaveLength(1));
    await waitFor(() => expect(data.fetchGuestFormAnswers).toHaveBeenLastCalledWith("w1", "lea", ["tom"]));
  });

  it("reports answers that failed to load, as loaded and empty", async () => {
    data.fetchGuestFormAnswers.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    await waitFor(() => expect(result.current.formAnswersFailed).toBe(true));
    expect(result.current.formAnswers).toEqual([]);
  });

  it("flags links that failed to load", async () => {
    data.fetchGuestLinks.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    await waitFor(() => expect(result.current.linksFailed).toBe(true));
  });

  it("adds a group it creates to the wedding's groups", async () => {
    data.addGuestGroup.mockResolvedValue({ id: "g2", name: "Climbing", color: "#eee" });
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    await waitFor(() => expect(result.current.allGroups).toHaveLength(1));
    let chip: unknown;
    await act(async () => {
      chip = await result.current.createGroup("Climbing");
    });
    expect(chip).toEqual({ id: "g2", name: "Climbing", color: "#eee" });
    expect(result.current.allGroups.map((g) => g.name)).toEqual(["Family", "Climbing"]);
  });

  it("reloads the guest, their links and the others on demand", async () => {
    const { result } = renderHook(() => useGuestRecord("w1", "lea"));
    await waitFor(() => expect(result.current.guest).toEqual(lea));
    data.fetchGuest.mockResolvedValue({ ...lea, first_name: "Léa" });
    data.fetchGuestLinks.mockResolvedValue([{ direction: "outgoing", kind: "partner_of", guest: tom }]);
    data.fetchGuests.mockResolvedValue([lea]);
    await act(async () => {
      await result.current.reloadGuest();
      await result.current.reloadLinks();
      await result.current.reloadOthers();
    });
    expect(result.current.guest?.first_name).toBe("Léa");
    expect(result.current.links).toHaveLength(1);
    expect(result.current.otherGuests).toEqual([]);
  });

  it("ignores answers that arrive after the page was left", async () => {
    let resolve!: (g: unknown) => void;
    data.fetchGuest.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result, unmount } = renderHook(() => useGuestRecord("w1", "lea"));
    unmount();
    await act(async () => resolve(lea));
    expect(result.current.guest).toBeUndefined();
  });
});
