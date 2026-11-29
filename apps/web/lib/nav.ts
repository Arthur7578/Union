/** The five tabs in the app shell's nav (icon rail on desktop, tab bar on
 *  mobile): Plan · Budget · Union · Guests · You (docs/product/organiser-ia.md). */
export type NavKey = "plan" | "budget" | "union" | "guests" | "you";

/**
 * The nav tab a route belongs to, or null when it belongs to none.
 *
 * Plan holds today, what's coming and the weekend; Budget holds the budget
 * and the vendors behind its lines; You holds the account, the wedding and
 * the team. Routes keep their older addresses for now.
 */
export function activeNavKey(path: string): NavKey | null {
  const under = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);
  if (under("/vendors/search")) return "union";
  if (under("/vendors") || under("/plan/budget")) return "budget";
  if (under("/account") || under("/plan/team")) return "you";
  if (under("/guests")) return "guests";
  if (under("/today") || under("/plan")) return "plan";
  return null;
}
