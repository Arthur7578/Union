"use client";

import { useEffect, useState } from "react";

/** Whole days until the wedding (0 on the day), refreshed every minute; null
 *  without a date and once the day has passed. */
export function useDaysLeft(eventDate: string | null | undefined) {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    if (!eventDate) return;
    const target = new Date(`${eventDate}T00:00:00`).getTime();
    const update = () => {
      const left = Math.ceil((target - Date.now()) / 86_400_000);
      // Math.max turns the -0 of the day itself into 0.
      setDays(left >= 0 ? Math.max(left, 0) : null);
    };
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, [eventDate]);
  return days;
}

/** Whether an element is on screen, for the dock to step aside. */
export function useInView<E extends Element>() {
  const [el, setEl] = useState<E | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "0px 0px -15% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return [setEl, inView] as const;
}

/**
 * Which section the guest is on, for the section chips: the last one whose top
 * has passed a line just under the chips. A band in the middle of the screen
 * missed short parts sitting above a long one (one question, a dress code):
 * they never reach the middle, so tapping their chip lit the next one. At the
 * very bottom, where a last short part can't scroll up to the line, the last
 * part on screen is the one.
 */
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    const list = key.split(",").filter(Boolean);
    let frame = 0;
    const update = () => {
      frame = 0;
      const bar = document.querySelector(".wp-chips")?.getBoundingClientRect().bottom ?? 0;
      const line = Math.max(bar, 56) + 24;
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let current: string | null = null;
      for (const id of list) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= line || (atBottom && window.scrollY > 0 && top < window.innerHeight)) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [key]);
  return active;
}
