# Organiser navigation: target structure

Status: agreed 2026-11-29; steps 1 to 6 of the order of work are implemented, step 2's leftovers included; step 0 is not. Scope: the couple and co-organisers on web (phone first). The guest portal and the vendor side are out of scope.

## The mission this structure serves

Union is an AI planner that works on the couple's behalf: it negotiates with vendors, tracks every deadline, and keeps the couple calm and in control. The couple decides; Union does the legwork; co-organisers plan alongside.

Five tabs, the same on a phone (bottom bar) and on desktop (rail), each answering one question:

| Tab (FR) | Question | Sections |
| --- | --- | --- |
| **Plan** (Planning) | What do I have to do, now and next? | Today · Coming up · Timeline |
| **Budget** (Budget) | What does it cost, and who do we hire? | By line · Vendors |
| **Union** (centre) | Hand something to Union | — |
| **Guests** (Invités) | Who is coming, and what do they receive? | List · Invitation · Hosting |
| **You** (Vous) | Me and this wedding | profile, wedding, team, how Union works, language |

Revised 2026-11-29 from an earlier five (Today, Vendors, Union, Guests, Plan) with the account behind an avatar in each page header. That avatar collided with each page's own buttons and sat outside the tab bar. Merging Today and Plan (one task list split in two: the florist approval appeared in both) freed the slot for **You**, and Budget took the vendors, since a budget is mostly the sum of vendor deals.

Sample screens stay where the vision puts them, marked Sample as today. When a feature becomes real, it replaces its sample in place: the structure does not move.

## One rule for tasks and activity

Today and Plan used to be two tabs showing task lists, with the florist approval in both (`today.approveFlorist`, `sample.thisWeek`). They are now one tab, Plan, with one task list:

- A task is one object with an owner (you, a co-organiser, Union) and a deadline.
- **Plan › Today** shows the tasks that need a decision from you now, then what Union is working on, then a single activity feed (Union, co-organisers, guests).
- **Plan › Coming up** shows the rest over time. A task is never decided in two places.
- There is one activity feed, in Plan › Today. "Who did what" leaves the Team page.

## Tabs

### Plan (Planning): "What do I have to do, now and next?"

Opens on **Today**. Sections at the top: Today (`/today`) · Coming up (`/plan`) · Timeline (`/plan/weekend`).

**Today**
1. Header: greeting, countdown, venue and date. No co-organiser faces: the team lives under the You tab (removed 2026-12-09).
2. **Needs you**: decisions only, and the one to-do list of the whole app. Vendor quotes to approve, Union's questions (stretch the budget or hold), and guest items that need a choice: guests to nudge, waiting guests with no email, possible duplicates, coming guests without a seat, unsure guests. The guest items come from `guestAttention()` (`packages/shared/src/guestAttention.ts`).
   - **Reminders stay manual until Union can send email** (issue #115). "Nudge" opens the couple's own mail app with the guests in Bcc and records nothing by itself; the couple can then note them as nudged. The switch point is `reminderMode` in `apps/web/lib/reminders.ts`. Any nudge here keeps this behaviour.
3. **Union is working on**: the live list of what Union is doing.
4. **Activity**: what Union, co-organisers and guests did (absorbs "Just closed" and Team's "Who did what").
5. One line "at a glance": guests confirmed, budget committed, days to go. Each links to its tab.

The "Union is handling three things" sentence stays as Sample content (owner's decision, 2026-11-30; the "On track" line went on 2026-12-25: the header speaks of tasks only when some are late); the count in the sentence comes from the sample list it introduces, and its old ending ("Nothing needs to worry you today — except one happy decision") went, since the real Needs you list can say otherwise.

**Coming up**: every task by deadline and owner (today's `/plan` list). Its header no longer repeats the countdown. **Real since 2026-12-25**: the couple's own tasks, grouped by month then no date, filtered by person and by done; a point to check is a task with only a title; the owner is a name, not an account. Today's Needs you leads with the next ones (late, within 7 days, or high priority without a date, then the following ones up to three), before the guest items. When nothing is left to do, it invites to add tasks and suggests three (#226), each to add or to turn down for good. What Union will do by itself is one sentence on the page, no longer sample tasks; the sample florist decision left Needs you, and its conversation opens from the sample "Union is working on".

**Timeline** (« Déroulé », `/plan/weekend`): the guests' programme and the organisers' run sheet in one list, read whole, on the organisation side only, or as guests see it (#187).

### Union (centre): "Hand something to Union"

This tab is only for delegating. How Union behaves in general is set in You › Union.

1. A composer: ask Union anything, or start a typed request. "Find a photographer" (today's `/vendors/search` briefing) is the first request type.
2. **Per-request latitude**, at the moment of delegating: the request shows the default ("Union checks with you before booking or paying") as a chip; tapping it changes it for this request only, with a link "Change the default" to You › Union.
3. Your open requests and their state (today's `/vendors/search/active`).

A started vendor search also appears on the Vendors board as "in motion"; its home is still the request here.

### Budget (Budget): "What does it cost, and who do we hire?"

Sections at the top: By line (`/plan/budget`) · Vendors (`/vendors`). Target: one list of budget lines (Florals, Photo, Dress, Rings, Honeymoon…), totals on top. Each line shows planned and committed amounts, its vendor if it has one, and where it stands (to do, in motion, booked); tapping a line with a vendor opens that vendor. By line is that list (sample data); the Vendors section stays beside it (decided 2026-11-29).

- A line need not have a vendor: the dress or the rings are plain lines.
- Vendor detail (`/vendors/[id]`): contacts, offers, signature, payments; the sample conversation is under it (`/vendors/[id]/conversation`). A vendor is added from the list.
- Compare vendors (`/vendors/compare`): vendors against each other on a theme or a service, opened from a link on both sections, not a section of its own.
- Payments (`/plan/budget/payments`): what is paid, what is left, the schedule, who pays.
- "Find a new vendor" opens the Union composer with that request type, instead of a second search entry.
- Budget is the one place that totals commitments and Union's savings; elsewhere they link here.

### Guests: "Who is coming, and what they receive"

Three segments at the top of the tab, each with one objective.

**List**: who is invited and where each stands.
- Search, RSVP filters, filter by group, headcount line, add a guest.
- A banner when possible duplicates exist, opening the review (today's `/guests/duplicates`).
- "Manage groups & roles" from the list (today's `/guests/groups`).
- Guest detail stays the record of one person: details, RSVP, form answers, relationships, invite link, per-guest overrides.
- The 10-tile tools grid goes; the reminder nudge moves to Today.

**Invitation**: what guests see and how they get it.
- Forms (RSVP and custom forms), with the plus-one and children defaults folded into the RSVP form (today's `/guests/permissions`).
- Sections of the invitation (today's `/guests/modules`) and their content (today's `/guests/page-content`).
- What guests see of the venue and the language they read (moved from You › Your wedding).
- Sending: SMS template and group link (today's `/guests/sms-template`, `/guests/group-link`).

**Hosting** ("Accueil" in French): where guests sit and sleep.
- Seating (reception and ceremony), stays and room blocks.

### You (Vous): "Me and this wedding"

Opens the account screen (`/account`). No page header carries an avatar any more: the tab is the way in, on a phone and on desktop.

- Profile.
- Your wedding: names, date, venue and address, guest target, style. Guest-facing visibility and language leave for Guests › Invitation.
- Team: co-organisers, invites, roles (`/plan/team` for now, under You; without the autonomy setting or the activity feed).
- **Artificial intelligence**: two rows, told apart by name. "Union's AI" is how Union works for you; "Your own AI" connects the assistant the organiser already uses (`docs/assistants.md`).
  - Default latitude: Ask first / Suggest / Auto (moved from Team). Requests start from it and can override it.
  - The accounts Union acts through: email for vendors, calendar, contacts (moved from You › Settings).
- Account: notifications (they are not about the AI), billing.
- Union Plus, Privacy, Help & feedback, Language (also on phone), Switch wedding, Sign out.
- You › Settings disappears: its only content (connected accounts) moves to You › Union.

## Where each current page goes

| Current route | Target | Change |
| --- | --- | --- |
| `/today` | Plan › Today | Decisions, Union at work, single activity feed |
| `/vendors/search`, `/vendors/search/active` | Union (`/union/photographer`, `/union/photographer/active`) | Became the first request type and its status; old routes redirect |
| `/vendors`, `/vendors/[id]`, `/vendors/[id]/conversation` | Budget › Vendors | Search entry points to Union |
| `/guests` | Guests › List | Tools grid and reminder leave |
| `/guests/[id]`, `/guests/new` | Guests › List | Unchanged |
| `/guests/groups`, `/guests/duplicates` | Guests › List | Reached from the list, not a tile |
| `/guests/forms`, `/guests/forms/[id]` | Guests › Invitation | Absorbs permissions |
| `/guests/permissions` | Guests › Invitation | Folded into the RSVP form; route redirects (done) |
| `/guests/modules`, `/guests/page-content` | Guests › Invitation | Grouped |
| `/guests/sms-template`, `/guests/group-link` | Guests › Invitation › Sending | Grouped |
| `/guests/rsvp-form` | (redirect) | Already a redirect; keep |
| `/guests/seating`, `/guests/stays` | Guests › Hosting (`/guests/hosting`) | Grouped |
| `/plan` | Plan › Coming up | Sub-nav chips replaced by the section tabs |
| `/plan/weekend` | Plan › Timeline | Section |
| `/plan/budget` | Budget › By line | Section |
| `/plan/team` | You › Team | Autonomy to You › Union, activity to Plan › Today |
| `/account/wedding` | You | Guest visibility and language to Guests › Invitation (`/guests/guest-view`, done) |
| `/account/settings` | (removed) | Connected accounts to You › Union; route redirects |
| `/account/settings/notifications` | You › Union | Grouped with latitude and connected accounts |

Moved routes keep a redirect, like `/guests/rsvp-form` does, so links already sent keep working.

## Phone and desktop

Phone is the main surface, and for many couples the only one: some have no computer. So **everything is designed for the phone first, and desktop adds width, never a capability.** Same structure, same screens.

**One URL per screen, on both.** Segments are routes (`/guests/invitation`, `/plan/budget`), so a link a co-organiser sends from a laptop opens the same place on a phone.

### Navigation

| | Phone (< 960px) | Desktop (≥ 960px) |
| --- | --- | --- |
| Tabs | Bottom bar, five tabs, Union raised in the centre | Narrow icon rail on the left (about 80px), the same five tabs with their labels under the icons, Union highlighted |
| Sections (Plan, Budget, Guests) | Tabs at the top of the screen | The same tabs at the top of the screen |
| Union | Centre button opens the Union tab | Rail entry, plus a keyboard shortcut that opens the composer from any page |
| You | Fifth tab, the person's initial | Fifth rail entry, the same initial |

Why a rail and not today's 248px sidebar:
- Five destinations fit a rail; a full sidebar pays off with many destinations or deep trees (Attio's lists a dozen-plus entries). Here each tab has at most three segments.
- It is the phone tab bar turned sideways: same five items, same labels, same segments at the top of the page. One pattern to learn and to build, not two.
- It gives back about 170px, which decides whether list and detail fit side by side on a laptop or a tablet in landscape (see below).
- Closest reference: Expensify, a phone-first app with five tabs and an AI assistant, uses exactly this on desktop: a labelled icon rail (Home, Inbox, Spend, Workspaces, Account) and the assistant's input on its home screen ([Mobbin](https://mobbin.com/screens/fe158849-8a56-4f4d-a955-32a265cc8ba5)). Canva, Productboard and Fresha also pair a rail with list and detail panes.

### Width: when list and detail sit side by side

Today every desktop page is the phone column (max 620px) beside the sidebar, the seating floor plan included.

Panes, measured from the current code:
- **List**: a guest row is a 38px avatar, a name that truncates and a 9px status dot (`guests/page.tsx`); it holds from about 280px, the search and the five RSVP filters need about 360px. Target **360px**.
- **Detail**: the guest page is already built for a phone (its widest rows are two 140px-min fields side by side, `guests/[id]/page.tsx`), so it works from 375px; it reads best at **480–620px**, today's desktop column.
- Gap between panes: 24px. Page padding on desktop: 32px each side.

Content needed: 360 + 24 + 480 = **864px**, plus 64px of padding. What that means for the screen:

| Navigation | Screen width needed | Laptops at 1280, 1366, 1440 | iPad landscape (1024, 1180) |
| --- | --- | --- | --- |
| Today's sidebar (248px) | about 1180px | yes | no, barely |
| Rail (80px) | about 1010px | yes | yes |

So the rule is not a screen width: **list and detail sit side by side when the content area is at least 864px wide**, written as a CSS container query on the page, not a media query. It then holds whatever the navigation, and in a browser window split in half, where the phone layout is the right one. Below 864px, the detail is its own screen, as on a phone.

On very wide screens the detail stops at 620px and the list takes the rest. Showing the guest list as a table with columns (group, RSVP, table, room) is for later.

Other pages:
- Today: two columns (Needs you, and Activity) on the same 864px rule.
- Seating, Budget, Timeline: use the full width.
- Form editor: the guest's view next to the editor on the same rule; on a phone the preview is a toggle (as today).
- You and simple settings: keep the narrow column, where long lines hurt reading.

### Everything done on a phone

The big set-up jobs must be designed for a phone, not merely survive on it:
- **Importing the guest list**: paste a list copied from Notes or WhatsApp; import a spreadsheet from the phone's files; let Union read a photo or screenshot of a list (fits the mission: Union does the typing). Picking from the phone's contacts only where the browser offers it (Chrome on Android does, Safari on iPhone does not).
- **Forms**: edit one question at a time, preview as a toggle.
- **Seating**: tap a table, then tap the guests to seat; the floor plan is for looking, and dragging is a bonus on large screens.
- **Budget**: a list of lines to add and edit, totals on top.
- **Interrupted sessions**: a phone gets put down mid-task. Long edits save as you go and reopen where they stopped.
- No action hidden behind hover: phones have none.

### Tests

`couple-*` specs already run on phone and desktop (`playwright.config.ts`); each step checks both layouts. Tablets: #141.

## Open points

- **Latitude lives in two places on purpose**: the default in You › Union, the override on each request. Risk: a couple sets "Auto" on one request and believes it is the default. The chip must say "for this request" and show the default next to it.
- **Guests has three segments**, the densest tab. Alternative: Hosting becomes its own tab and Union moves out of the bar into a floating button. Not chosen because a sixth destination does not fit a phone tab bar.
- **French label of the third Guests segment: decided 2026-11-29, "Accueil".** Arthur kept "Accueil" for the segment and renamed the Friday welcome evening of the Weekend section "Bienvenue", so the two no longer collide. ("← Retour à l'accueil" on sign-in is the home page, a different context.)
- **Label of the centre tab**: "Union" says the brand, not the action. "Ask Union" is a candidate; worth a quick test.
- **Tablets in portrait** (768–959px) keep the phone layout for now; landscape tablets get the rail and the side-by-side panes. Revisit with data: #141.
- No usage data backs this (tracking: #140). Checked 2026-11-29: there is no Google Tag Manager or Google Analytics in the code; the Contentsquare SDK is in the code but `NEXT_PUBLIC_CONTENTSQUARE_CLIENT_ID` is not set on Vercel, so it never loads (0 visits recorded); `@vercel/analytics` is mounted but Web Analytics is not enabled on the Vercel project. The structure comes from reading the code and the mission, not from watching a couple plan.

## Order of work

Each step ships alone, with its browser tests and its rows in `docs/testing/flows.md`; moved routes need their path updated in `e2e-prod/organiser.spec.ts`.

0. Turn tracking on (no code: set the Contentsquare ID on Vercel, enable Web Analytics), so the moves below can be measured.
1. **Done 2026-11-29.** Five tabs Plan · Budget · Union · Guests · You on the bottom bar and the desktop rail (which replaces the sidebar); section tabs on Plan (Today, Coming up, Weekend) and Budget (By line, Vendors); no avatar in page headers; language under You; You › Union (latitude, connected accounts, notifications); Account › Settings removed.
2. **Done 2026-11-30** (#148): Guests segments List / Invitation / Hosting (`/guests`, `/guests/invitation`, `/guests/hosting`), tools grid removed, groups and duplicates reached from the list. Leftovers done 2026-11-30: the plus-one and children defaults, with the children cap, live in the RSVP form's "Extra guests" card and `/guests/permissions` forwards there; what guests see of the venue and their language moved from Your wedding to Guests › Invitation › Venue & language (`/guests/guest-view`), which refuses a tier the saved address can't support and links to Your wedding (`addressVisibilityGap`, `packages/shared/src/addressVisibility.ts`).
3. **Done 2026-11-29.** Activity feed from Team to Plan › Today (`today/ActivityFeed.tsx`, wording in `lib/activity.ts`); Team keeps only the people. The feed sits at the end of Today until step 4 restructures the page.
4. **Done 2026-11-30.** Plan › Today restructured in design system v2 (`ds-task` cards): header with countdown, venue, date and the team's faces (to Team); Needs you with the real guest items first (`today/GuestTasks.tsx`, manual nudge kept) and the sample florist decision; Union is working on (Sample); one feed that absorbs the sample "Just closed" item (still marked Sample) and says when it could not load; one line at a glance (guests confirmed, budget committed from the sample lines with `budgetTotals`, days to go), each linking to its tab. Needs you and Activity sit side by side from 864px of content width. Figures in `lib/today.ts`.
5. **Done 2026-11-29**, as Sample screens (no requests table yet). Union tab as the request hub at `/union`: composer (says it is a sample when used), request types with "Find a photographer" first (`/union/photographer`), open requests; per-request latitude (`union/LatitudeChip.tsx`, levels in `packages/shared/src/latitude.ts`) says "for this request" and names the default with a link to You › Union, and is carried to the running search in the URL until requests are saved. `/vendors/search` and `/vendors/search/active` redirect.
6. **Done 2026-11-29**, on sample data. Budget › By line is one list of lines (planned, committed, vendor, status; a quote under negotiation shows apart and is not counted as committed), totals computed from the lines (`packages/shared/src/budget.ts`); a line with a vendor opens it. Decided with the owner: the Vendors section stays next to it. Adding and editing lines waits for a budget table. **Revised 2026-12-24:** real data. A line has a quantity, a category and the quotes received for it (`/plan/budget/[id]`); it goes from to price, to choose, to chosen, to committed once the quote is signed. Vendors lists the suppliers behind the quotes, delivery counted once each. Not there yet: a planned amount per line or a ceiling, payments and due dates; the vendor detail (`/vendors/[id]`) stays a sample and is no longer linked from Budget. **Revised 2026-12-25:** an offer can cover several lines (a package, one price, taken whole); a forecast range beside the committed amount; lines grouped by service, own category, vendor or stage; vendors listed under each service they do, with or without a quote yet; suggested lines stay available under the list.
