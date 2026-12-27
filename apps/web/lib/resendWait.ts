"use client";

import { useCallback, useEffect, useState } from "react";

/** Seconds Supabase asks to wait before sending this address another code
 *  ("…you can only request this after 9 seconds."). The delay only comes in
 *  the error's text; null when the error is about something else. */
export function resendWaitSeconds(err: unknown): number | null {
  const message = err instanceof Error ? err.message : "";
  const seconds = Number(message.match(/only request this after (\d+) seconds?/i)?.[1] ?? 0);
  return seconds > 0 ? seconds : null;
}

/** Seconds left, counted from the clock so a phone that slept stays right. */
export function useCountdown(): { left: number; start: (seconds: number) => void } {
  const [until, setUntil] = useState(0);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(next);
      if (next === 0) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [until]);

  const start = useCallback((seconds: number) => {
    setLeft(seconds);
    setUntil(Date.now() + seconds * 1000);
  }, []);

  return { left, start };
}
