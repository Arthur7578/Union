/**
 * Where signing in leads: the choice of a wedding, or back to an assistant's
 * request for access that needed a session first. Only that page can be asked
 * for, so a link to the sign-in form cannot send anyone elsewhere.
 */
export const consentPath = (authorizationId: string) => `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`;

export const signInThenConsent = (authorizationId: string) => `/sign-in?authorization_id=${encodeURIComponent(authorizationId)}`;

export function afterSignIn(search: string): string {
  const id = new URLSearchParams(search).get("authorization_id");
  return id ? consentPath(id) : "/choose-wedding";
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
