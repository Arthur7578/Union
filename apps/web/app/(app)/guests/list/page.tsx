import { redirect } from "next/navigation";

/**
 * The guest list used to live here; it is now Guests › List at /guests.
 * Kept so links already shared still open the list, with their filters.
 */
export default async function OldGuestListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) sp.append(key, v);
  }
  const qs = sp.toString();
  redirect(qs ? `/guests?${qs}` : "/guests");
}
