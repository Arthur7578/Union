// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useActiveSection, useDaysLeft, useInView } from "./pageHooks";

/** A stand-in IntersectionObserver the test drives by hand. */
class FakeObserver {
  static all: FakeObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  constructor(
    public callback: (entries: Array<{ target: Element; isIntersecting: boolean }>) => void,
    public options?: { rootMargin?: string },
  ) {
    FakeObserver.all.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  disconnect() {
    this.disconnected = true;
  }
  fire(entries: Array<[Element, boolean]>) {
    act(() => this.callback(entries.map(([target, isIntersecting]) => ({ target, isIntersecting }))));
  }
}

beforeEach(() => {
  FakeObserver.all = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("useDaysLeft, the countdown", () => {
  it("counts whole days to the wedding, and 0 on the day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 5, 9, 15, 0));
    const { result, rerender } = renderHook(({ date }) => useDaysLeft(date), { initialProps: { date: "2027-06-12" } });
    expect(result.current).toBe(3);

    rerender({ date: "2027-06-09" });
    expect(result.current).toBe(0);
  });

  it("moves on by itself as time passes, without a reload", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 5, 10, 23, 59, 30));
    const { result } = renderHook(() => useDaysLeft("2027-06-12"));
    expect(result.current).toBe(2);
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current).toBe(1);
  });

  it("is nothing without a date, and nothing once the day has passed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 5, 13, 9, 0));
    expect(renderHook(() => useDaysLeft(null)).result.current).toBeNull();
    expect(renderHook(() => useDaysLeft("2027-06-12")).result.current).toBeNull();
  });
});

describe("useInView, for the dock to step aside", () => {
  it("follows whether the element is on screen, and lets go of it on unmount", () => {
    const { result, unmount } = renderHook(() => useInView<HTMLDivElement>());
    expect(result.current[1]).toBe(false);

    const card = document.createElement("div");
    act(() => result.current[0](card));
    const observer = FakeObserver.all.at(-1)!;
    expect(observer.observed).toEqual([card]);

    observer.fire([[card, true]]);
    expect(result.current[1]).toBe(true);
    observer.fire([[card, false]]);
    expect(result.current[1]).toBe(false);

    unmount();
    expect(observer.disconnected).toBe(true);
  });

  it("stays out of view where the browser has no IntersectionObserver", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { result } = renderHook(() => useInView<HTMLDivElement>());
    act(() => result.current[0](document.createElement("div")));
    expect(result.current[1]).toBe(false);
  });
});

describe("useActiveSection, for the section chips", () => {
  const sections = (...ids: string[]) =>
    ids.map((id) => {
      const el = document.createElement("section");
      el.id = id;
      document.body.appendChild(el);
      return el;
    });

  it("names the first section on screen, in page order", () => {
    const [word, weekend, reply] = sections("gh-word", "gh-weekend", "gh-reply");
    const { result } = renderHook(() => useActiveSection(["gh-word", "gh-weekend", "gh-reply"]));
    const observer = FakeObserver.all.at(-1)!;
    expect(observer.observed).toEqual([word, weekend, reply]);
    expect(result.current).toBeNull();

    observer.fire([[reply, true], [weekend, true]]);
    expect(result.current).toBe("gh-weekend");
    observer.fire([[weekend, false]]);
    expect(result.current).toBe("gh-reply");
    observer.fire([[reply, false]]);
    expect(result.current).toBeNull();
  });

  it("skips a section that is not on the page", () => {
    const [reply] = sections("gh-reply");
    renderHook(() => useActiveSection(["gh-dress", "gh-reply"]));
    expect(FakeObserver.all.at(-1)!.observed).toEqual([reply]);
  });

  it("watches again when the sections change, and drops the old watch", () => {
    sections("gh-word", "gh-reply");
    const { rerender } = renderHook(({ ids }) => useActiveSection(ids), { initialProps: { ids: ["gh-word", "gh-reply"] } });
    const first = FakeObserver.all.at(-1)!;
    rerender({ ids: ["gh-reply"] });
    expect(first.disconnected).toBe(true);
    expect(FakeObserver.all.at(-1)!.observed.map((el) => el.id)).toEqual(["gh-reply"]);
  });
});
