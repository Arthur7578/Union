/** The organiser's pages, by the start of their address. A new folder in
 *  app/(app) is added here (returnTo.test.ts checks). */
const ORGANISER_PAGE = /^\/(account|guests|plan|today|union|vendors)(\/|$)/;
const HOME = "/today";

/**
 * The page a link led to, carried in `?next=` through signing in and choosing
 * a wedding. Only an organiser's page of Union: a link cannot send anyone
 * elsewhere. Read as a browser would, so `/plan/..//evil.example` is refused.
 */
export function wantedPage(search: string): string {
  const next = new URLSearchParams(search).get("next");
  if (!next?.startsWith("/")) return HOME;
  try {
    const base = "https://union.invalid";
    const url = new URL(next, base);
    return url.origin === base && ORGANISER_PAGE.test(url.pathname) ? url.pathname + url.search + url.hash : HOME;
  } catch {
    return HOME;
  }
}

/** `step` (signing in, choosing a wedding), then on to `page`. */
export const stepThen = (step: "/sign-in" | "/choose-wedding", page: string) =>
  page === HOME ? step : `${step}?next=${encodeURIComponent(page)}`;

/**
 * Where signing in leads: the choice of a wedding, then the page wanted, or
 * back to an assistant's request for access that needed a session first.
 */
export const consentPath = (authorizationId: string) => `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`;

export const signInThenConsent = (authorizationId: string) => `/sign-in?authorization_id=${encodeURIComponent(authorizationId)}`;

export function afterSignIn(search: string): string {
  const id = new URLSearchParams(search).get("authorization_id");
  return id ? consentPath(id) : stepThen("/choose-wedding", wantedPage(search));
}

/** The address of an assistant to go back to; null for one that would run
 *  something here instead of leaving. */
export function leaveTo(url: string): string | null {
  try {
    return /^(javascript|data|vbscript|blob|file):$/.test(new URL(url).protocol) ? null : url;
  } catch {
    return null;
  }
}
