import { groupMomentsByDay, resolveText, type StoredText, type WeddingEvent } from "@union/shared";
import type { DBInvitation } from "@/app/guest/[token]/page";
import { dayLabel } from "./dateLabels";
import { formatGuestAddress } from "./guestAddress";
import { getDictionary, LOCALES, type Locale } from "./i18n";
import { shownParts } from "@/app/guest/[token]/pageParts";

/**
 * The wedding as one calendar event (#177), with only what this guest's page
 * shows: the programme when the couple shows it, the address once revealed.
 * Null while the wedding has no date.
 */
export function weddingEvent(invitation: DBInvitation, locale: Locale): WeddingEvent | null {
  const { wedding } = invitation;
  if (!wedding.first_day) return null;
  const t = getDictionary(locale);
  const say = (v: StoredText) => resolveText(v, locale, LOCALES) || "";
  const moments = shownParts(invitation).includes("weekend") ? (invitation.guest_page?.moments ?? []) : [];
  const days = groupMomentsByDay(moments);
  const programme = days.map((d) =>
    [
      dayLabel(d.date, locale),
      ...d.moments.map((m) => {
        const what = [say(m.title), say(m.place)].filter(Boolean).join(", ");
        const when = m.day_part ? t.weddingPage.dayParts[m.day_part] : m.starts_at ? t.carton.time(m.starts_at) : "";
        return when ? `${when} · ${what}` : `· ${what}`;
      }),
    ].join("\n"),
  );
  return {
    id: invitation.guest.id,
    title: t.carton.eventTitle([wedding.partner_one, wedding.partner_two].filter(Boolean).join(" & ")),
    firstDay: wedding.first_day,
    lastDay: wedding.last_day,
    moments: days.flatMap((d) => d.moments.map((m) => ({ date: d.date, startsAt: m.starts_at, dayPart: m.day_part }))),
    location: [wedding.venue_name, formatGuestAddress(wedding)].filter(Boolean).join(", ") || null,
    description: programme.join("\n\n") || null,
  };
}
