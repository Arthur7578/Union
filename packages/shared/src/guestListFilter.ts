/**
 * Which guests a status filter and a search box let through, and the latest
 * replies — the logic behind the couple's guest list and the guests hub.
 * Kept free of the web so the native app can reuse it if it restarts.
 */

export type GuestStatusFilter = "all" | "coming" | "maybe" | "waiting" | "declined";

export const GUEST_STATUS_FILTERS: readonly GuestStatusFilter[] = [
  "all",
  "coming",
  "maybe",
  "waiting",
  "declined",
];

type RsvpStatusLike = "attending" | "maybe" | "declined" | "pending" | string;

export type FilterableGuest = {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  guest_group?: string | null;
  role?: string | null;
  /** Every group the guest is in, the legacy `guest_group` included. */
  groups?: ReadonlyArray<{ name: string }> | null;
  welcome_seen_at?: string | null;
  rsvps?: { status?: RsvpStatusLike | null; responded_at?: string | null } | null;
};

/** Reads a filter from a URL value; anything unknown is "all". */
export function parseGuestStatusFilter(value: string | null | undefined): GuestStatusFilter {
  return (GUEST_STATUS_FILTERS as readonly string[]).includes(value ?? "")
    ? (value as GuestStatusFilter)
    : "all";
}

/** The status a guest counts under: no RSVP row yet means waiting. */
export function guestReplyStatus(guest: FilterableGuest): RsvpStatusLike {
  return guest.rsvps?.status ?? "pending";
}

function matchesStatus(guest: FilterableGuest, filter: GuestStatusFilter): boolean {
  const status = guestReplyStatus(guest);
  switch (filter) {
    case "coming":
      return status === "attending";
    case "maybe":
      return status === "maybe";
    case "waiting":
      return status === "pending";
    case "declined":
      return status === "declined";
    default:
      return true;
  }
}

/** Case- and accent-insensitive, so "lea" finds Léa. */
function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** The groups a guest is in, by name: the memberships, else the legacy column. */
function groupNamesOf(guest: FilterableGuest): string[] {
  const names = (guest.groups ?? []).map((g) => g.name);
  if (guest.guest_group && !names.includes(guest.guest_group)) names.push(guest.guest_group);
  return names;
}

/** Every group used by at least one guest, sorted for a picker. */
export function guestGroupNames(guests: readonly FilterableGuest[]): string[] {
  const all = new Set<string>();
  for (const g of guests) for (const name of groupNamesOf(g)) if (name.trim()) all.add(name);
  return [...all].sort((a, b) => a.localeCompare(b));
}

/**
 * Whether a guest has opened their invitation: the welcome stamps
 * `welcome_seen_at` the first time. A companion replied for by someone else
 * may never open it, so "not opened" is no proof they didn't hear of it.
 */
export function openedInvitation(guest: FilterableGuest): boolean {
  return !!guest.welcome_seen_at;
}

export function filterGuests<G extends FilterableGuest>(
  guests: readonly G[],
  filter: GuestStatusFilter,
  query: string,
  group: string | null = null,
): G[] {
  const q = fold(query.trim());
  return guests.filter((g) => {
    if (!matchesStatus(g, filter)) return false;
    if (group && !groupNamesOf(g).includes(group)) return false;
    if (!q) return true;
    const hay = fold(
      [g.first_name, g.last_name, g.email, g.guest_group, g.role].filter(Boolean).join(" "),
    );
    return hay.includes(q);
  });
}

/** Guests who have replied, newest reply first, at most `limit`. */
export function latestReplies<G extends FilterableGuest>(guests: readonly G[], limit: number): G[] {
  return guests
    .filter((g) => guestReplyStatus(g) !== "pending" && !!g.rsvps?.responded_at)
    .sort((a, b) => b.rsvps!.responded_at!.localeCompare(a.rsvps!.responded_at!))
    .slice(0, Math.max(0, limit));
}
