// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resendWaitSeconds, useCountdown } from "./resendWait";

describe("resendWaitSeconds", () => {
  it("reads the delay from Supabase's message", () => {
    const say = (s: string) => new Error(`For security purposes, you can only request this after ${s}.`);
    expect(resendWaitSeconds(say("9 seconds"))).toBe(9);
    expect(resendWaitSeconds(say("1 second"))).toBe(1);
  });

  it("leaves every other error alone", () => {
    expect(resendWaitSeconds(new Error("email rate limit exceeded"))).toBeNull();
    expect(resendWaitSeconds(new Error("you can only request this after 0 seconds"))).toBeNull();
    expect(resendWaitSeconds("nope")).toBeNull();
  });
});

describe("useCountdown", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts down to zero, then can start again", () => {
    const { result } = renderHook(() => useCountdown());
    expect(result.current.left).toBe(0);

    act(() => result.current.start(3));
    expect(result.current.left).toBe(3);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.left).toBe(2);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.left).toBe(0);

    act(() => result.current.start(5));
    expect(result.current.left).toBe(5);
  });

  it("catches up after the page was asleep", () => {
    const { result } = renderHook(() => useCountdown());
    act(() => result.current.start(60));
    vi.setSystemTime(Date.now() + 50_000);
    act(() => vi.advanceTimersByTime(250));
    expect(result.current.left).toBe(10);
  });
});
