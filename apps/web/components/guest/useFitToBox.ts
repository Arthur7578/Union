import { useEffect, type RefObject } from "react";

/**
 * Sets `--fit` on `el` to the largest factor in [min, max] at which what is
 * inside still fits in it, and tells the caller whether it still does not fit
 * at `min`. Stylesheets multiply their font sizes by `var(--fit, 1)`.
 *
 * The box is the card's side: a fixed-ratio sheet, so the text has to adapt to
 * the room, not the other way round. Measured from the children's own layout
 * (offsetTop and offsetHeight), which a transform on the card does not change
 * and which, unlike scrollHeight, also counts what spills over the top of a
 * vertically centred box.
 */
export function useFitToBox(
  ref: RefObject<HTMLElement | null>,
  { min, max, step = 0.02 }: { min: number; max: number; step?: number },
  onResult: ((overflows: boolean) => void) | undefined,
  dependsOn: unknown,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const overflows = () => {
      const kids = [...el.children] as HTMLElement[];
      if (kids.length === 0) return false;
      const style = getComputedStyle(el);
      const room = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const first = kids[0];
      const last = kids[kids.length - 1];
      return last.offsetTop + last.offsetHeight - first.offsetTop > room + 0.5;
    };

    const fit = () => {
      // A side that is turned away (display: none) has no size to fit.
      if (el.clientHeight === 0) return;
      let factor = max;
      el.style.setProperty("--fit", String(factor));
      while (overflows() && factor > min + 1e-6) {
        factor = Math.max(min, Math.round((factor - step) * 1000) / 1000);
        el.style.setProperty("--fit", String(factor));
      }
      onResult?.(overflows());
    };

    fit();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    observer?.observe(el);
    void document.fonts?.ready.then(fit);
    return () => observer?.disconnect();
    // `onResult` is read when the effect runs; the text and the sizes are what refit it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, min, max, step, dependsOn]);
}
