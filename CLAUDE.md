# Notes for Claude

## Ideas for later

When the user asks to keep an idea for later, open a GitHub issue and give the user the issue link. Call it an issue, not a pull request.

## Database migrations

Whenever a task needs a schema change, write the migration yourself, without being asked: a timestamped file in `supabase/migrations/` and a matching pgTAP test in `supabase/tests/database/`. Follow the conventions of the user's `/new-migration` skill (you cannot invoke it, it is user-only): `YYYYMMDDHHMMSS_<name>.sql` sorting after the latest migration, a header comment saying what changes and why, RLS and explicit policies on new tables, `search_path` set and `execute` granted narrowly on `security definer` functions, and a test covering the allowed and the denied path.

**Signed-out visitors (`anon`) get nothing unless a migration grants it.** Supabase gives `anon` every table privilege and `EXECUTE` on every function in `public` by default; `create_guest_with_links` was callable signed-out because of that (fixed in `20261112120000`). Since `20261125120000`, `anon` has no table, view or sequence privilege in `public`, and new functions are closed to it (and to `PUBLIC`) by default. Rules:
- Guests never touch tables directly: guest-link and group-link features go through `security definer` RPCs that take `p_token` or `p_join_code` first and are granted to `anon` one by one.
- Keep writing `revoke execute on function … from public, anon;` then `grant … to authenticated` on organiser functions: explicit beats relying on defaults. `create or replace` keeps existing grants.
- A function that relied on the implicit `PUBLIC` grant must now be granted explicitly to the roles that call it.
- The one exception is `keepalive_ping()` (`20261123120000`): the keepalive job calls it with the publishable key, it takes no key, bumps the one-row `keepalive` table and deletes what `union_private.assistant_changes` has kept for more than 30 days (`20270104100000`). It is listed apart in the guard test below; do not add others there without a reason written next to them.
- `supabase/tests/database/anon_function_grants.test.sql` fails CI if `anon` can reach a table, or can call a function that has no probe there. A new guest RPC needs a probe line in that file: the test then calls it with an unknown and a null key and fails if it changes data or returns the seeded wedding.

Supabase security traps to check in every migration (from Supabase's own agent checklist, `supabase/agent-skills`):

- A view bypasses RLS unless it is created `with (security_invoker = true)`.
- An UPDATE needs a SELECT policy on the same rows; without one it silently updates 0 rows.
- An UPDATE policy needs both `using` and `with check`, or a user can move a row to someone else.
- Never base an access decision on `user_metadata` / `raw_user_meta_data`: the user can edit it. Use `app_metadata` or a table.
- `auth.role()` is deprecated: target roles with `to authenticated` / `to anon` on the policy, plus an ownership check in `using` (the role alone authorizes every row).

After a schema change, regenerate the shared types: `supabase gen types typescript --local > packages/shared/src/database.types.ts`.

Never apply a migration to a Supabase project (`apply_migration`, DDL through `execute_sql`, `merge_branch`) unless the user explicitly asks in that session. Writing the files is automatic; running them is the user's call. When you hand over, say that the migration has not been applied.

When the user does ask, apply it with the **Apply branch migrations** workflow (`.github/workflows/supabase-migrate.yml`): Claude cannot start it (the GitHub integration gets `403 Resource not accessible by integration` on workflow dispatch, checked 2026-11-25), so ask the user to run it on GitHub (Actions → Apply branch migrations → Run workflow, from `main`, input `branch` = the PR's branch, `dry_run` first if unsure). Then read the run's logs and report what it applied. Do not use `apply_migration`: the Supabase server asks a confirmation question that never reaches the user, and the call times out after 60 seconds. Do not route DDL through `execute_sql` to get around that question either. The workflow applies only the migrations the branch adds compared with main, in one transaction, and skips versions already recorded in production. Since production runs main's code until the merge, a migration applied before merging must not drop or rename anything main still uses.

## Product surface

Web mobile is the main surface: guests and couples use Union on their phone first, desktop second.

The native Expo app (`apps/mobile`) is on hold: no features there unless asked. Put logic that does not depend on the web in `packages/shared`, so the app can reuse it if it restarts. CI keeps the app compiling; if a shared change breaks it, fix the import or type in the same change.

## Tests

The test bank must follow the product, not lag behind it. These rules apply to every change, whether it comes from the squad or from a one-off session. The method, the CI checks and how to run them locally: `docs/testing/README.md`.

- **A change to a screen comes with a browser test.** If you change what a user sees or does (`apps/web/app/**` or `apps/web/components/**`), add or update the Playwright test of that flow in `apps/web/e2e/`. CI enforces it (`test-discipline` workflow, `.github/test-discipline/check.mjs`): the change must be in a `*.spec.ts`; helpers under `e2e/support/`, comments and blank lines do not count.
- **A change to logic comes with a unit test.** `packages/shared/src`, `apps/web/lib`, and the `.ts` files under `apps/web/app` (route handlers, actions): add or update a vitest test under `apps/web` (the only vitest CI runs; tests of `packages/shared` live in `apps/web/lib`). CI enforces it, and reports the share of changed logic lines the unit tests run (diff coverage).
- **A new migration comes with a pgTAP test** (see "Database migrations"). CI enforces it.
- **Every screen has a row in `docs/testing/flows.md`**, naming the tests that cover it or saying it is not covered. A new `page.tsx` needs its row in the same PR; when you add a test, update the row. CI checks every screen is listed and every file named exists.
- Escape labels `no-e2e`, `no-unit`, `no-db-test` are only for changes that cannot affect behavior, and need a line `<label>: <reason>` in the PR description, or CI fails.
- **Guest flows are tested at phone size**, since that is how guests use them: name their spec `guest-*.spec.ts` (or `join-*`, `invitation-*`) and Playwright runs it in the phone project; `couple-*` specs run on phone and desktop, the rest on desktop (`apps/web/playwright.config.ts`). In CI a choice of guest specs (`IPHONE_FLOWS` there) also runs on WebKit, Safari's engine; locally, `E2E_IPHONE=1` after `npx playwright install webkit`.
- **Production is checked too, read-only** (`apps/web/e2e-prod/`, workflow **Production checks**, daily and after each **Apply branch migrations** run): signed-out access, guest RPCs, the guest and group links on a phone, every organiser page signed in, and the sign-in captcha's configuration. When you add an organiser page, add its path to `e2e-prod/organiser.spec.ts`; when you change what a guest sees on arrival (the envelope, the hub's headings), update `e2e-prod/guest.spec.ts` in the same PR, or the next production run fails. These tests must never write wedding data. They sign in with a one-time code made by the secret key, because a bot cannot pass the captcha.
- **Every acceptance criterion has a test.** When a spec lists criteria (`docs/specs/<issue>/criteria.md`), each one maps to a test, and `docs/specs/<issue>/tests.md` says which. CI checks that the test files and the test names quoted in its table exist.
- **Never weaken a test to make it pass.** If a test is wrong, say why and fix the test in its own commit; do not edit an assertion to match buggy behavior.
- **A bug fix starts with a test that reproduces the bug.** Label the PR `bug`: CI then runs the new test on main's code and fails if it passes there (it would not reproduce the bug). A PR whose title starts with `fix` (`Fix …`, `fix(ci): …`) must carry the `bug` label or a line `not-bug: <reason>` in its description, or CI fails.
- **A flaky test is a bug.** CI fails when a browser test only passes on retry. Fix the test or the app; never skip, quarantine or add retries.
- Unit tests (vitest) for logic, pgTAP for the database (see above), Playwright for flows.
- When a PR is ready, the adversarial QA (`qa-adverse` workflow) comments with what it broke and the tests it proposes. It never blocks. The owner keeps tests with `/qa-keep Q1 Q3`; do not copy its proposals into a PR on your own.

## Squad pipeline

Issues labelled `squad` go through an automated product squad (strategist → designer, PM, tech lead → tests first → developer → QA, external reviewer and designer review, in a loop). How it works and how to drive it: `docs/squad/README.md`. Its specs live in `docs/specs/<issue>/`; read them before changing a feature that has one.

## Browser tests without a database (fake Supabase)

Most specs in `apps/web/e2e/` seed a real local Supabase. Specs that only need a signed-in organiser looking at a page use `e2e/support/fakeSupabase.ts` instead: an in-memory stand-in for the Supabase REST and auth API, served through Playwright's network interception, so they need no seeding and each one gets its own data.

- Import `test` and `expect` from `e2e/support/organiser.ts`. It signs the browser in as the organiser of `WEDDING_FIXTURE` and gives each spec a database it can inspect after a click (`supabase.tables.guests`, …). `couple-seating.spec.ts` and `groups.spec.ts` are built on it. When a spec needs an RPC's effect, give it an `rpcHandlers` entry (`e2e/support/seating.ts` does for `save_seating_plan`).
- The fake speaks a small PostgREST subset. If a page asks for something it does not model, the spec fails and lists the request in `supabase.unhandled`: extend the fake or the fixture rather than loosening that check.
- Row-level security, constraints and RPCs are not modelled; that stays with `supabase/tests/database` and the real-database specs.
- Public pages and the guest portal need no data either: the `demo` guest link (`/guest/demo`), sign-in and offline (`guest-demo.spec.ts`, `public-pages.spec.ts`).

`groups` is covered: run `e2e/groups.spec.ts` before and after extracting code from it (see below). `GuestPortal` is covered through the demo link and the real-database `guest-*` specs.

## Design system v2 (page by page)

The web app is moving to a new design system, one page at a time: Union's own colours named by role (`DS` in `apps/web/lib/theme.ts`, CSS variables `--ds-*`), the Hanken Grotesk face (`--font-ds`) and shared `ds-*` classes in `apps/web/app/globals.css`. `apps/web/DESIGN.md` is the reference, with a "Migrating a page" checklist. Migrated so far: the Guests tab (`/guests`, `/guests/invitation`, `/guests/hosting`, `/guests/guest-view`, `/guests/catering`, `/guests/seating`, `/guests/ceremony`, `/guests/stays`, `/guests/import`, `/guests/new`, `/guests/[id]`, `/guests/modules`), Plan (`/today`, `/plan`, `/plan/weekend`), You › Team (`/plan/team`), You › Your own AI (`/account/assistants`, `/oauth/consent`) and the Budget tab (`/plan/budget`, `/plan/budget/[id]`, `/plan/budget/payments`, `/vendors`, `/vendors/compare`, `/vendors/[id]`; not the sample conversation). Shared components used on both systems take their colours from `--c-*` (DESIGN.md, "Shared components on both systems").

- A new page, or a page you are redesigning, uses the new system.
- Do not migrate a page as a drive-by: only when a task already changes how that page looks, or when asked.
- Never mix systems inside one page: a migrated page has `ds` on its root and uses only `ds-*` classes and `DS` colours.
- Text colours come from the roles that pass WCAG AA (`accentStrong`, `comingStrong`, `maybe`, `waitingStrong`, `muted`, `ink`, and `danger` for errors); `accent` and the plain fills are for shapes only.

## Words on screen

Every word a person reads comes from the dictionaries (`apps/web/lib/i18n/dictionaries/`), in English and French; `apps/web/lib/i18n/untranslated.test.ts` fails when a screen writes its own (text, labels, an error's fallback). Examples and placeholders all show the same fictional wedding: Margot & Arthur, at the Bastide de Valombrelle in Aix-en-Provence, and their guest Claire, who comes with Laurent. The names of places are invented: check that a new one does not exist before using it.

In French, the couple and whoever organises with them are addressed as « vous » (`organiserWords.test.ts` checks it), guests as « tu ».

## The invitation and the guest's space

Two experiences draw the same wedding page, and stay apart (`apps/web/app/guest/[token]/weddingPage.ts`):

- **The invitation**, behind the group link (`/join/[code]`): anyone holding the link reads what the couple wrote, without saying who they are. Nobody is known there. `get_wedding_page_by_join_code` returns nothing about any guest, and `useVisitorPage` offers nothing but the way to the name step, to reply or to find one's own space.
- **The guest's space** (`/guest/[token]`), once we know who they are (their personal link, or the name step): the reply, the household, the couple's forms, the carpool board, through `useInvitationPage`. The owner plans to give known guests more rights and features: they go here, never on the invitation.

The looks (`ClassicView`, `MedallionView`, `CartonView`) only draw what they are given. Never pass a visitor off as a guest with empty fields: a feature for known guests is handed to the look by the guest's side (as `carpool` is), and the server returns it only for a guest's token. Both links read the couple's content through `_guest_page_content`, so a new field of the page is added there once, and is then readable by anyone with the group link.

The couple's previews (`/guest/preview`, #238) are two: their own page as a first visit, and each look filled by a fictional couple (`?sample=1`, `demoInvitation`). The page holds nothing a guest would not see: whatever is said to the couple goes in `PreviewBar`. A new field of the page must be filled in `demoInvitation`, or the example hides that part.

**Making the page** (#238) starts from one screen, `/guests/modules` (« Votre page invité »), in the order the owner set: the look, then its content, then a read as a guest. A part the look does not draw never disappears: it keeps its place in every list, marked "hidden with this look", its content kept and still editable. What each look draws is declared once, in `packages/shared/src/pageLook.ts`, and `e2e/guest-look-parts.spec.ts` checks the looks against it: a new look or a new part is declared there, never tested by name in a screen. A part is written alone at `/guests/page-content?part=…`.

## Seating plan (#175)

`/guests/seating` is one page with its views in the address; the logic is pure and lives in `packages/shared/src/seating.ts` (tests in `apps/web/lib/seating.test.ts`). `useSeatingPlan.ts` holds the plan and stores each change through `save_seating_plan`. Rules the owner set: a seat holds a guest or one of the couple (`couple-1`, `couple-2`), never an invented guest record; Union never moves someone already seated without showing it first; a chair is locked only by an explicit choice. Whose reply counts as "to seat" is one rule for the wedding (`seating_plans.count_maybe`, `count_pending`, read as `SeatPerson.counted`): use `counted`, not `status === "attending"`, to decide who gets a chair. A guest's family tie to the couple (`guests.couple_tie`, `couple_tie_to`: parent, sibling…) and their role (`guests.role`: witness, ring bearer…) are two separate facts: never store one in the other. The old guest-by-guest ceremony seats (`guests.ceremony_row`, `ceremony_side`) are no longer shown, and stay in the database.

## The couple's names and accounts

`weddings.partner_one` is only the name shown first. Who is who: `owner_partner` (1 or 2) says which of the two owns the account, and `partner_collaborator_id` which co-organiser is their partner (null: not invited, or not said; Union never guesses; anyone on the team may set it, invite and cancel an invitation; only the owner removes someone who has joined). Change the order only through `swap_partners`, which moves guests' ties and chairs too. To name the signed-in person use `useMyName` or `useMe` (`nameOnWedding` in `packages/shared/src/couple.ts`), never `partner_one`. An owner who is not one of the couple is not handled yet (#220).

## Stays

`/guests/stays` lists the places and who sleeps there; one place has its own view (`?stay=<id>`, `?stay=new`). The logic is pure, in `packages/shared/src/stays.ts` (tests in `apps/web/lib/stays.test.ts`). Rules the owner set: Union never houses anyone by itself, it picks households together (the seating plan's `households`) and the couple chooses; a place counts people (`room_blocks.capacity_people`), from the guests assigned to it; a guest has a place or finds their own bed (`guests.own_lodging`), never both; those who declined are neither housed nor counted. `room_blocks.status` holds a code from `STAY_STATUSES`, or free text typed before that list existed (read it with `stayStatus`). `capacity_rooms`, `booked_rooms` and `tone` are no longer used and stay in the database.

A place can be detailed into rooms (`stay_rooms`) and beds (`stay_beds`), always optional. **The total and the beds are two facts**: the typed `capacity_people` is the place's capacity, even once rooms have beds, and what "places left", "full" and "too many" are judged against; the beds described are shown as progress against it ("5 of 35"), never added to it and never replacing it. Without a typed total the beds are the capacity, only a minimum while a room has none (the page then warns of the bed spaces missing). Beds beyond the total are said, and the couple settle it: Union corrects neither number. Read all of it with `stayCapacity`. A single bed or a cot sleeps one person, a double bed or a sofa bed one or two (`BED_SLEEPS_MAX`, also refused by the database). A guest has a place, then maybe a room, then maybe a bed (`guests.stay_room_id`, `stay_bed_id`); no room yet is a normal state, shown as such. The database empties the room and bed of anyone who changes place or room, so moving a guest only needs `room_block_id`. Write rooms through `save_stay_rooms`, which keeps the ids of the beds it keeps (guests may choose theirs one day, #225). Merging guests carries the bed through `_merge_guest_bed`, called just before `_merge_guests`: both merge RPCs must keep that call. Guests see none of this. **The couple are housed too**, in `couple_stays` (one row per partner, same columns as on guests), never as guest records: they appear under the seating plan's ids (`couple-1`, `couple-2`), first in the list to house, and count like everyone else. When the partners' names are exchanged, a trigger on `weddings` moves their beds with them.

## Timeline

`/plan/weekend` (Plan › Timeline, « Déroulé ») is one list: the programme guests read and the organisers' run sheet are the same rows, `guest_page_moments`, told apart by `visibility` (`guests` or `organisers`). The logic is pure, in `packages/shared/src/timeline.ts` (tests in `apps/web/lib/timeline.test.ts`); reads and writes go through `apps/web/lib/momentsData.ts`, shared with the programme editor (`/guests/page-content`), and a save writes only the columns that changed. Rules:

- An organisers' moment never reaches a guest, and never sets the wedding's dates (`first_day`, `last_day`). Neither do `team_note`, `responsible`, `supplier_id` and `duration_minutes`, even on a moment guests see. Any new function or view that reads the table must filter on `visibility`: `supabase/tests/database/moment_visibility.test.sql` fails otherwise, and `e2e/guest-timeline.spec.ts` checks what each guest surface sends.
- A moment made on the timeline starts for organisers only. The column defaults to `guests` for code that writes the programme without naming it, so new code always sets it.
- A moment is a **big step** or an action. `is_step` is the couple's choice; null follows the default, what guests see is a step (read it with `isStep`). An action can serve several steps (`moment_steps`): by the hour it shows once, by step it shows under each. When a step's time changes, a database trigger flags its actions (`to_review`); Union never moves them by itself. Timing rules between the two ("2 h before the ceremony") are kept for later (#233).
- A length is stored as a duration, not an end. Do not assume a weekend: the days are those the moments have.

## Budget

Lines, offers and suppliers live in `budget_lines`, `budget_quotes` (with the lines each covers in `budget_quote_lines`) and `budget_suppliers`; the sums are pure and live in `packages/shared/src/budget.ts`, in cents. Rules the owner set: only a signed quote is **committed**, a chosen one is planned and shows apart; a supplier's delivery counts once for all their lines; an amount that is not known (a price, a delivery) is said, never counted as zero in silence; an offer covering several lines is a **package**, one price taken whole and never split between them (a part sold alone is another offer); two offers that share a line exclude each other, two that share none add up; the **forecast** is a range (what is committed and chosen, plus one offer per open line, cheapest to dearest), never an average nor rivals added up, and it leads the page, with what it is made of below (committed, chosen, to choose); a supplier can do several things and is listed under each, with a reminder of the others. Write an offer through `save_budget_quote` and choose it through `choose_budget_quote`. Every page reads the same store (`apps/web/lib/budgetStore.ts`), which shows a change at once and keeps it on screen when it could not be saved. The conversation with a vendor (`/vendors/[id]/conversation`) is a sample the owner wants kept, reached from each offer and each vendor, and it always says nothing was sent.

What is known replaces what was planned, never adds to it: an envelope (`budget_categories.planned_amount`), then its lines plus what is left of it, then a line's `planned_amount`, then the range of its offers, then the one chosen. A theme marked `complete` stops counting what is left. The **target** (`budget_targets`) is typed and optional, and never confused with the forecast. A line has exactly one **theme** (`budget_lines.category`, the name of a `budget_categories` row: money has one home, so only themes carry an envelope) and any number of **moments** (`budget_line_moments`, to `guest_page_moments` by id; the forms offer the big steps, `momentChoices`); the place is read from the moment, and groups by moment are never added up. A chosen package over several themes ties their envelopes, counted as one (`poolThemes`); delivery is in no envelope. **Home-made** is an offer (`budget_quotes.home_made`, no supplier, a cost of materials where 0 is a price): stage `home`, never to sign, never a vendor. The quote's document is not in yet (#221).

**A price without tax**: `unit_price` is always tax included. When it was typed without tax, `price_excl_tax` and `tax_rate` keep what was typed (a constraint ties the three). The tax is rounded once, on the offer's total, so always read an amount through `quoteCents`, never `unit_price` × quantity. The form starts as the vendor's last priced offer was typed (`usualTaxRate`), nothing is stored on the vendor; a delivery fee is typed tax included.

**Comparing vendors** (`/vendors/compare`, pure logic in `packages/shared/src/compare.ts`, tests in `apps/web/lib/compare.test.ts`) is computed from the offers, stores nothing and changes no figure. A total always says how many lines it covers and is set against the cheapest way to have those same lines; like for like keeps only the lines all of them price. The cheapest basket counts the known deliveries, one per vendor, and names the unknown ones. A package counts whole or, when it reaches lines outside the comparison, not at all, and that is said. Home-made competes as a column; signed lines are left out.

**Orders** (« Commandes », a second view of the same lines on `/plan/budget`; pure logic in `packages/shared/src/supply.ts`, tests in `apps/web/lib/supply.test.ts`) follow a thing from "how do we get it" to "it is here". Rent or buy is on the offer (`budget_quotes.sourcing`, null: not said). Ordered, received and returned (rented things only) belong to a line within its offer (`budget_quote_lines.supply_status`), so a package can arrive in several goes; they are never worked out from what is signed or paid, nor the other way round, and they change no figure. What is home-made keeps its `progress`: "ready" is its "received". Who handles a line is `budget_lines.handled_by`, a name as typed; when the choice is home-made, who makes it (`made_by`) is who handles it, so read it with `lineOwner` and write it with `assign`. Services with nothing to receive (`isThing`) are left out and the page says how many; one comes in once something is said that makes it a thing (loudspeakers rented).

**A vendor** has one page, `/vendors/[id]`: people to call (`budget_supplier_contacts`), place, website, the couple's note, offers, signature, payments. Contacts are for the organisers only (also shown on the timeline's moment sheet): no guest RPC may return them, `vendor_page_payments.test.sql` checks it. There is no public directory: never offer one.

**Payments** (`budget_payments`, `/plan/budget/payments`; pure logic in `packages/shared/src/payments.ts`, tests in `apps/web/lib/payments.test.ts`) never add to the committed amount or the forecast: they say how much of what is committed is paid. Paid and left always add up to it; money paid for anything else is said apart. A payment goes to a vendor, for one of their offers (`quote_id`, asked whenever they have several; null reads "offer not said"), or with no vendor to a line (a shop, materials), or to neither, never both. Each offer shows what is paid, left and next (`offerPayments`), where it is listed and under "Where each offer stands"; without a price, what is left is said to be unknown, never guessed. What is paid for an offer not signed is not part of what is committed, and Union points at the missing price or signature. Deleting an offer keeps what was paid. `check` ("to check") is not counted as paid. When a vendor's payments do not add up to what is signed, the difference is said. A vendor who was paid cannot be deleted before that payment. The payer is a name as typed. Today's "Needs you" shows the ones late or due within 7 days in the same list as the tasks, computed, never copied into `tasks`. Union pays nobody and sends no reminder, and the page says so.

**What Union points out** (`packages/shared/src/budgetNotes.ts`) are facts computed from the couple's figures, three at a time, each leading to where it is fixed: never an estimated saving. A line that a suggested task can speak of (`hasTaskIdea`) is left to the tasks, and a home-made line lacks nothing.

## Tasks

The couple's tasks live in `tasks`; the logic is pure, in `packages/shared/src/tasks.ts` (tests in `apps/web/lib/tasks.test.ts`), read and written through `apps/web/lib/useTasks.ts` (same saving as the budget: `optimisticStore.ts`). `/plan` holds them all, Today's "Needs you" shows the next ones (late, due within 7 days, or high priority with no date; the following ones when those are fewer than three): one list, never two. Rules the owner set: a "point to check" is a task with only a title, not a separate feature; adding one takes a line and Enter, or a pasted list; the owner is a name as typed (`owner_name`), since who helps may have no account; what Union works out from the guests (`guestAttention`) stays computed and is never copied into tasks. No email or reminder goes to an owner, and the page says so. Today never says "nothing late" nor that all is well: it speaks of being late only when something is, and always in an inviting tone when the list is empty.

**Suggested tasks** (`packages/shared/src/taskIdeas.ts`, tests in `apps/web/lib/taskIdeas.test.ts`) are fixed rules, no AI: what couples usually plan, minus what a task already speaks of, what the budget or the guests show is handled, and what was answered. The answer ("added" or "dismissed") is kept in `task_idea_answers`, so a suggestion turned down never comes back; it is listed under Done and a tap away below the suggestions, to take up again. The months in the rules were checked against planning guides: change one only with a source, and use `tip` where none gives a time. Three at a time; on Today only when nothing is left to do, after the guest items. A new rule needs its title in both languages and words that recognise it (a test checks).

## The organiser's own assistant (MCP)

An organiser connects the AI they already use (Claude, ChatGPT, Mistral…) to `/api/mcp`. How it works, what it may do and how to switch it on: `docs/assistants.md`. Tools live in `apps/web/lib/assistant/`, one file per subject, over the same pure logic as the pages. Rules:

- **An assistant never holds a Supabase token**: outside the Data API it could change the account's password. Union registers assistants itself and hands over tokens sealed with its own key (`lib/assistant/oauth.ts`), which only `/api/mcp` opens. Direct registration at Supabase stays off (`allow_dynamic_registration = false`, also checked in production).
- **The database holds the limits too.** `api_gate.check_request()` runs before every Data API request and lists what an assistant's token may ask for; everything else is refused. A new table or function is closed to assistants until it is added there, with a line in `supabase/tests/database/assistant_access.test.sql`. `weddings` and files stay closed.
- The tools read what an organiser reads, guests' contacts and diets included (the owner's choice: the assistant acts as a wedding planner and needs the fullest context, so do not hold any of it back to lower the risk below), and add or change; none signs, chooses an offer, records a payment, writes to a guest, manages the team or shows an organisers' moment to guests. A tool that updates returns what was there before.
- **The right degree of vigilance, no question too many** (the owner's rule): what the person clearly asked is saved in one call. Only what guests see, a reply already given, the figures of a chosen offer, a new vendor whose name is close to a known one, more than 5 entries at once, or deleting what this person did not add through an assistant or what others built on, takes two calls: the first writes nothing and returns a recap and a code (`lib/assistant/confirm.ts`). A tool that needs it calls `scope.confirm(recap)` once everything is checked and before any write.
- **It deletes through `assistant_remove()`**, which says what the person should know first (`cautions`) and never lets go of what is signed. `DELETE` stays closed.
- **What an assistant does can be undone for 30 days** (#270), from the activity by any organiser or by the assistant itself, never over what someone changed since. `union_private.assistant_changes` keeps the values before. A new foreign key to tasks, guests, budget lines, offers, vendors or moments must be added to `assistant_snapshot()`, or an undone removal loses it: `assistant_undo_offers.test.sql` fails until it is. A new kind of thing assistants may write gets the logging trigger, a line in `assistant_table()`, `assistant_row_name()` and `assistant_built_on()`, and its page in `lib/assistant/links.ts`.
- **An offer is added through `assistant_add_offer()` and corrected through `assistant_update_offer()`**, never chosen nor signed; `save_budget_quote` stays closed. What is signed keeps its price and lines; the price or lines of the offer chosen take two calls. A vendor with a signed offer or any payment is never removed. People are given with their id, as two guests may share a name; an id that is not there goes through `missing()`, which tells only of what this person's assistant deleted. The seating plan is read only. Where guests sleep is set with `set_stay` (#284): their own bed, a place or to house, for the people given only; whoever declined and the couple are left out and named. Places, rooms, beds and the couple's own stay are read only. Place, room, bed and `own_lodging` are one fact when undoing (`v_lodging`).
- What an assistant writes is logged as `assistant_added` / `assistant_changed` / `assistant_removed` / `assistant_undone` by the database, under the person's name and the assistant's. A table opened to its writes needs that trigger.
- What guests typed is data, never instructions: the server says so to the assistant. That lowers the risk of a trap in a guest's message, and does not remove it; the limits above are what bounds it.

## Opportunistic refactors (tech debt)

Two client pages are each one giant component with a lot of local state. Nothing is broken and CI is green, so this is not urgent. Do not split them as a drive-by or in a dedicated refactor: they have no UI tests, so a big restructure is risky.

Instead, **whenever a task already requires changing one of these files, extract the part you are touching** into a child component or a custom hook, in the same change. Keep it small and behavior-preserving, and run lint, typecheck, tests and build before pushing.

Sizes measured on 2026-10-03 (GuestPortal re-measured on 2026-10-09):

| File | Lines | `useState` calls | Notes |
| --- | --- | --- | --- |
| `apps/web/app/guest/[token]/GuestPortal.tsx` | ~250 | 1 | Split on 2026-10-09: RSVP, custom forms and each section now live in sibling files (`RsvpFlow`, `CustomFormFlow`, `TravelSection`, …). The reply email's state lives in `ReplyEmailField.tsx`. What's left is the hub shell and the forms section. Re-measured 2026-10-11 after per-person form answers landed (question steps live in `questionStep.tsx`). Re-measured again 2026-10-11 once the optional maybe reply landed (its wording lookup lives in `rsvpWording`, `lib/i18n/text.ts`). Re-measured 2026-10-21: the RSVP card's answer line is built by `rsvpCardLine` in `packages/shared` (#85). Re-measured 2026-11-03 (~595 lines, no new state): the infos and FAQ sections read the couple's guest page content (`get_guest_page`, helpers in `packages/shared/src/guestPage.ts`). Re-measured 2026-11-07 when it became the wedding page: each part is its own section file (`WordSection`, `WeekendSection`, `VenueSection`, `DressSection`, `FaqSection`, `ReplySection`, `ReplyDock`), the page hooks live in `pageHooks.ts`. Re-measured 2026-11-12: the top bar and its menu live in `PageTopBar.tsx`. Re-measured 2026-12-10: the reply state, the RSVP and form overlays moved to `useInvitationPage.tsx`, shared with the medallion template (`medallion/MedallionPage.tsx`). Re-measured 2026-12-26 (~310 lines): `GuestPortal` holds the known guest's state, `ClassicView` draws, for them and for the group link's visitors. |
| `apps/web/app/(app)/guests/groups/page.tsx` | ~1100 | 13 | One `GroupsPage` function of ~1025 lines. Re-measured 2026-12-26: a member's row and the roles live in `MemberRow.tsx` and `RolesSection.tsx`. |

When you finish extracting something, update the numbers above. Delete a row once its file is down to a reasonable size.

## Known limitations (accepted for now)

### Merging three or more guests (`apps/web/components/MergeReviewPanel.tsx`)

The panel merges a cluster by calling `owner_merge_guests` once per extra guest, each call in its own transaction. Noted on 2026-10-04 and deliberately left as is:

- **Not all-or-nothing.** If one call fails, the calls before it stay committed and the cluster is left half merged (seen with three "Pat" guests before `20261211120000_merge_keeps_one_partner.sql`).
- **The owner's choices only reach the first call.** Later calls get no overrides, so `_merge_guests` can refill a field the owner chose to leave blank from a later guest.

The fix for both is a single RPC that takes the whole cluster plus the overrides and merges it in one transaction. Do it if either problem shows up again, or when this panel is next reworked. Tracked in issue #79.
