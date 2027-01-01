/**
 * Where an organiser's page sends someone who cannot be shown it yet: to sign
 * in, to answer an invitation, to choose one of their weddings (kept per tab,
 * so a link opened in a new one always asks again) or to make the first.
 * Null while it is being read, and once the page can open. Every page that
 * reads the chosen wedding needs this: without it, it waits for ever.
 */
export function organiserGate(state: {
  authLoading: boolean;
  signedIn: boolean;
  weddingLoading: boolean;
  invited: boolean;
  hasWedding: boolean;
  needsSelection: boolean;
}): "/sign-in" | "/invitation" | "/choose-wedding" | "/onboarding" | null {
  if (state.authLoading) return null;
  if (!state.signedIn) return "/sign-in";
  if (state.weddingLoading) return null;
  if (state.invited) return "/invitation";
  if (state.hasWedding) return null;
  return state.needsSelection ? "/choose-wedding" : "/onboarding";
}
