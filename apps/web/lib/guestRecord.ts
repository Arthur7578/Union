import type { Guest, Wedding } from "@union/shared";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./i18n";

/** An age as typed on the guest record: blank is none, a number is clamped
 *  to 0–130, anything else is none. */
export function parseAge(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = Math.max(0, Math.min(130, parseInt(raw, 10)));
  return Number.isFinite(n) ? n : null;
}

/** The language a guest reads: the one the couple set for them, else the
 *  one they picked in their invitation, else the wedding's, else `fallback`. */
export function guestLanguage(
  guest: Pick<Guest, "locale" | "chosen_locale">,
  wedding: Pick<Wedding, "default_locale"> | null,
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  for (const l of [guest.locale, guest.chosen_locale, wedding?.default_locale]) {
    if (isLocale(l)) return l;
  }
  return fallback;
}
