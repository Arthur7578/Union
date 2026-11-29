import type { Autonomy } from "./index";

/**
 * How much Union may do on its own for one request (docs/product/organiser-ia.md,
 * "Per-request latitude"). The wedding holds the default (`weddings.autonomy`,
 * set in You › Union); a request can override it for itself only.
 */
export const AUTONOMY_LEVELS: readonly Autonomy[] = ["ask", "suggest", "auto"];

/** A level read from a URL or a stored value, or null when it is not one. */
export function parseLatitude(value: unknown): Autonomy | null {
  return typeof value === "string" && (AUTONOMY_LEVELS as readonly string[]).includes(value)
    ? (value as Autonomy)
    : null;
}

/**
 * The level a request runs with: its own override when it has one, else the
 * wedding's default, else "ask" (Union checks with the couple first).
 * `overridden` is true only when the override differs from the default, so
 * picking the default again does not read as a change.
 */
export function requestLatitude(
  weddingDefault: unknown,
  override?: unknown,
): { level: Autonomy; defaultLevel: Autonomy; overridden: boolean } {
  const defaultLevel = parseLatitude(weddingDefault) ?? "ask";
  const own = parseLatitude(override);
  const level = own ?? defaultLevel;
  return { level, defaultLevel, overridden: level !== defaultLevel };
}
