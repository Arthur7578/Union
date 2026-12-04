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
  /** Sections whose tops sit where the test says, below a 120px chip bar. */
  function layout(tops: Record<string, number>) {
    const bar = document.createElement("nav");
    bar.className = "wp-chips";
    bar.getBoundingClientRect = () => ({ bottom: 120 }) as DOMRect;
    document.body.appendChild(bar);
    for (const id of Object.keys(tops)) {
      const el = document.createElement("section");
      el.id = id;
      el.getBoundingClientRect = () => ({ top: tops[id] }) as DOMRect;
      document.body.appendChild(el);
    }
  }
  const scroll = (y: number) =>
    act(() => {
      Object.defineProperty(window, "scrollY", { value: y, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    });

  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    Object.defineProperty(document.documentElement, "scrollHeight", { value: 5000, configurable: true });
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("names nothing while the top of the page is on screen", () => {
    layout({ "gh-word": 700, "gh-reply": 1400 });
    const { result } = renderHook(() => useActiveSection(["gh-word", "gh-reply"]));
    expect(result.current).toBeNull();
  });

  it("names the last section whose top passed the line under the chips", () => {
    const tops = { "gh-word": 700, "gh-dress": 1500, "gh-faq": 1800, "gh-reply": 2100 };
    layout(tops);
    const { result } = renderHook(() => useActiveSection(Object.keys(tops)));
    // Scrolled to La tenue: its top lands just under the chips.
    for (const id of Object.keys(tops)) (tops as Record<string, number>)[id] -= 1380;
    scroll(1380);
    expect(result.current).toBe("gh-dress");
  });

  it("names a short part tapped from its chip, even with the reply right under it", () => {
    // One question, 255px high, just under the chips; the reply fills the middle.
    layout({ "gh-word": -900, "gh-dress": -300, "gh-faq": 120, "gh-reply": 375 });
    const { result } = renderHook(() => useActiveSection(["gh-word", "gh-dress", "gh-faq", "gh-reply"]));
    scroll(1369);
    expect(result.current).toBe("gh-faq");
  });

  it("names the last part on screen at the very bottom, where it can't reach the line", () => {
    layout({ "gh-faq": -200, "gh-reply": 400 });
    Object.defineProperty(document.documentElement, "scrollHeight", { value: 2000, configurable: true });
    const { result } = renderHook(() => useActiveSection(["gh-faq", "gh-reply"]));
    scroll(1200);
    expect(result.current).toBe("gh-reply");
  });

  it("skips a section that is not on the page, and stops listening on unmount", () => {
    layout({ "gh-reply": 100 });
    const remove = vi.spyOn(window, "removeEventListener");
    const { result, unmount } = renderHook(() => useActiveSection(["gh-dress", "gh-reply"]));
    expect(result.current).toBe("gh-reply");
    unmount();
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
  });
});
