# Guest journey: the card, the page, the reply

Status: agreed 2026-12-06 (owner), not implemented yet. Scope: what a guest sees on their personal link (`/guest/[token]`) and on the group link (`/join/[code]`) once they are recognised, on a phone first. The organiser's editors are in scope only where a rule below needs a setting.

Read this before changing the faire-part (`components/guest/FairePartEnvelope.tsx`, `lib/fairePart.ts`) or the wedding page (`app/guest/[token]/`).

## Why this exists

The review of 2026-12-04 found the guest page doing every job at once: the faire-part, then a hero that repeats it, then the couple's word signed again, then the full logistics (exact address, hour-by-hour programme, hotels, carpool, dress code), and the reply last, about 5,160 px (eight phone screens) down. Nothing said what each part is for, so each new part was added to the same scroll. This document gives each part one job and says which information belongs where.

## Four parts, one job each

| Part | Its job | The guest's question | Ends with |
| --- | --- | --- | --- |
| **The card** (faire-part, in its envelope) | Announce. The emotional moment, the printed object. | "Who invites me, to what, when, roughly where?" | **Respond** (primary), "See the details" (secondary) |
| **The page, before a reply** | Help decide. | "Can I come, and what am I saying yes to?" | The reply card |
| **The reply** (RSVP flow, full screen) | Collect the answer. | "What do they need from me?" | Thanks, then back to the page |
| **The page, after a reply** (the guest space) | Prepare. | "How do I get there, where do I sleep, what do I wear, when is what?" | Nothing to finish; forms if the couple has any |

### Rules

1. **Say each thing once.** The card announces; the page does not announce again. No hero that repeats the card's names, "invite you" line and date; the page opens on the couple's word. The names live in the top bar, the date in "The essentials". The footer does not repeat names and date.
2. **The card is a printed object.** It holds what a paper faire-part would: names, the guest's first name, the dates, the region or city, the couple's own words. Never logistics, never a status ("you replied yes"), never a form. Its wording is the couple's (`faire_part_copy`), with Union's default.
3. **The card is shown once.** First visit only (`welcome_seen_at`), replayable from the menu ("See the invitation again"). The group link shows it every time (shared door, as today).
4. **Replying is the goal of the first visit.** On the card, "Respond" is the primary action and opens the RSVP at its first question. "See the details" is secondary. On the page, the reply dock stays until the guest has replied.
5. **Before a reply, only what helps decide.** Short: two to three screens. The rest waits for a yes.
6. **What is reserved is withheld by the server, not hidden by the screen.** Same mechanism as the shuttle today (`get_guest_page` returns it only to a household with a yes). A guest who has not replied must not find reserved information in the page source or the network response.
7. **A household counts as coming when one of its people said yes or maybe** (owner's decision, 2026-12-06: a maybe is deciding, and the details help). Today the server counts only a yes, for the shuttle; that changes with the rest.
8. **After a no, the page is a thank-you**: the couple's word, the guest's answer, "change my mind" while replies are open. No logistics.
9. **One header, from the card to the guest space**: language, the couple's monogram, the menu (which holds "See the invitation again"). The faire-part does not have its own top bar (today it has a language switch and "Skip" of its own, and the page has `PageTopBar`).
10. **Before a reply, the page keeps the card's world.** It reads as the rest of the stationery laid on the table, on the card's paper colour: the couple's letter, an optional photo, the countdown, the details card, the reply card with its seal. Once answered, the reply card turns over, as the invitation card did: thanks on the back, and the way into the guest space. One object, one gesture, used twice; no second envelope (owner, 2026-12-06). After a reply, the page turns practical (the guest space). Mock-up: https://claude.ai/artifact/HaPYsU8TTUHw32x1A1bGNZ

## Where each piece of information goes

"All" = every guest with the link, before any reply. "Coming" = someone in the household said yes or maybe. The **default** is what a new wedding gets; **couple can change** means a setting per part in Guests › Guest experience ("Visible to: all guests / guests who are coming").

| Information | Card | Default | Couple can change | Today |
| --- | --- | --- | --- | --- |
| Couple's names, guest's first name | yes | All | no | same |
| Date(s) | yes | All | no | same |
| Region / city / country | yes, as `address_visibility` allows | All | via `address_visibility` | same |
| The couple's word | its own short text on the back | All | no | same |
| **The essentials**: one line per day ("Friday evening: welcome drinks"), no hours or places | no | All | no | new part |
| Reply deadline | no | All | no | on the reply card |
| Who the invitation covers: plus-one, children | no | All | no | not said before the RSVP flow |
| FAQ | no | All | yes | All |
| Venue name and exact address, map links | no | **Coming** | yes | All (one global tier) |
| Programme in detail (hours, places), add to calendar | no | **Coming** | yes | All |
| Getting there (train, plane, car) | no | **Coming** | yes | All |
| Shuttle | no | Coming | no | yes only (server) |
| Where to stay | no | **Coming** | yes | All |
| Dress code | no | **Coming** | yes | All |
| Carpool | no | Coming | no | All, with sample trips (#109): hidden until real |
| The couple's other forms | no | Coming | no | Coming (yes or maybe) |
| Moments for some groups only | no | that group, coming | yes | not built (#104) |

`address_visibility` keeps its meaning (what anyone with the link may know of the place); the exact address becomes a second tier for guests who are coming.

## Reply states the page must tell apart

From #178: the page never mixes "you replied" with "replies are not open".

| | Not replied | Replied |
| --- | --- | --- |
| Open | Call to reply, deadline | Their answer, change it |
| Not open yet | "Replies open on …" | Their answer (rare: an earlier reply) |
| Closed | "Replies closed on …", contact the couple | Their answer, read-only, saying replies are closed |
| Not published | No reply card | Their answer, read-only |

## What changes from today

1. Card: "Respond" becomes primary, "See the details" secondary (`FairePartEnvelope`).
2. Page: remove the hero arch and the footer repeat; open on the word; add "The essentials" (`GuestPortal`, new section).
3. Server: a per-part "visible to" setting and a second address tier, applied in `get_invitation` / `get_guest_page` (migration + pgTAP: a pending guest gets nothing reserved, a coming household gets it).
4. Organiser: "Visible to" per part in Guests › Guest experience, and the preview by guest state (#105), so the couple can check what a pending, coming and declined guest sees.
5. Carpool hidden while it shows sample trips (#109).
6. Reply states per the table above (#178).

## Decided

- **Maybe reads like a yes**, the shuttle included (owner, 2026-12-06).

## Open questions

1. **Group link before the guest is recognised:** shows only the card without a name; unchanged.
2. **Tu or vous** per guest (#88) and the order of the names (#84) change the card's wording: cheap to do when the card is touched.

## Related issues

#178 reply states · #105 preview by guest state · #104 moments per group · #109 carpool · #177 add to calendar (belongs to the page after a reply) · #88 tu/vous · #84 order of names · #113 language switch contrast · #107 draft and publish.
