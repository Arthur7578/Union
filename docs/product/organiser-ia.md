# Organiser navigation: target structure

Status: proposal, 2026-11-29. Not implemented. Scope: the couple and co-organisers on web (phone first). The guest portal and the vendor side are out of scope.

## The mission this structure serves

Union is an AI planner that works on the couple's behalf: it negotiates with vendors, tracks every deadline, and keeps the couple calm and in control. The couple decides; Union does the legwork; co-organisers plan alongside.

So the app answers four questions, and each tab owns exactly one:

| Question | Tab |
| --- | --- |
| What needs me now, and what has been done? | **Today** |
| Hand something to Union | **Union** (centre button) |
| Who am I working with, and where does each stand? | **Vendors** |
| Who is coming, and what do they receive? | **Guests** |
| What is left before the day, and what does it cost? | **Plan** |

Everything about *me and this wedding* (profile, wedding facts, team, subscription, notifications, privacy, language) lives in **Account**, opened from an avatar in the header of every top-level page, on phone and desktop.

Sample screens stay where the vision puts them, marked Sample as today. When a feature becomes real, it replaces its sample in place: the structure does not move.

## One rule for tasks and activity

Today and Plan both showed task lists, and the florist approval appears in both (`today.approveFlorist`, `sample.thisWeek`). Rule:

- A task is one object with an owner (you, a co-organiser, Union) and a deadline.
- **Today** shows only tasks that need a decision from you now, then what Union is working on, then a single activity feed (Union, co-organisers, guests).
- **Plan › Timeline** shows every task over time. A task that needs a decision links to it; it is not decided twice.
- There is one activity feed, in Today. "Who did what" leaves the Team page.

## Tabs

### Today: "What needs me, and what was done"

1. Header: countdown, venue and date, co-organiser avatars (link to Team).
2. **Needs you**: decisions only. Vendor quotes to approve, Union's questions (stretch the budget or hold), and guest items that need a choice: guests who have not replied (nudge), possible duplicates to confirm, an unpublished form.
3. **Union is working on**: the live list of what Union is doing.
4. **Activity**: what Union, co-organisers and guests did (absorbs "Just closed" and Team's "Who did what").
5. One line "at a glance": guests confirmed, budget committed, days to go. Each links to its tab; no full stats here.

Leaves Today: nothing new; the hard-coded "On track" and "three things" lines become computed or go.

### Union (centre): "Hand something to Union"

This tab is only for delegating. How Union behaves in general is set in Account › Union.

1. A composer: ask Union anything, or start a typed request. "Find a photographer" (today's `/vendors/search` briefing) is the first request type.
2. **Per-request latitude**, at the moment of delegating: the request shows the default ("Union checks with you before booking or paying") as a chip; tapping it changes it for this request only, with a link "Change the default" to Account › Union.
3. Your open requests and their state (today's `/vendors/search/active`).

A started vendor search also appears on the Vendors board as "in motion"; its home is still the request here.

### Vendors: "Who I work with, and where each stands"

- Board: booked / in motion / to do (today's `/vendors`).
- Vendor detail: the conversation, the deal, approve (today's `/vendors/[id]`).
- Add a vendor (today's `/vendors/new`).
- "Find a new vendor" opens the Union composer with that request type, instead of a second search entry.

Savings shown here link to Budget, which is the one place that totals them.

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
- What guests see of the venue and the language they read (moved from Account › Your wedding).
- Sending: SMS template and group link (today's `/guests/sms-template`, `/guests/group-link`).

**Placement**: where guests sit and sleep.
- Seating (reception and ceremony), stays and room blocks.

### Plan: "What is left before the day, and what it costs"

Three segments:
- **Timeline**: every task by deadline and owner (today's `/plan` list).
- **Budget** (today's `/plan/budget`): the one place that totals commitments and Union's savings.
- **Weekend**: the run-of-show (today's `/plan/weekend`).

Team leaves Plan.

### Account (avatar, every top-level page)

- You: profile.
- Your wedding: names, date, venue and address, guest target, style. Guest-facing visibility and language leave for Guests › Invitation.
- Team: co-organisers, invites, roles (moved from `/plan/team`, without the autonomy setting or the activity feed).
- **Union**: how Union works for you, in one place.
  - Default latitude: Ask first / Suggest / Auto (moved from Team). Requests start from it and can override it.
  - The accounts Union acts through: email for vendors, calendar, contacts (moved from Account › Settings).
  - What Union tells you, and when (today's Notifications page).
- Union Plus, Privacy, Help & feedback, Language (also on phone), Switch wedding, Sign out.
- Account › Settings disappears: its only content (connected accounts) moves to Account › Union.

## Where each current page goes

| Current route | Target | Change |
| --- | --- | --- |
| `/today` | Today | Decisions, Union at work, single activity feed |
| `/vendors/search`, `/vendors/search/active` | Union | Become the first request type and its status |
| `/vendors`, `/vendors/[id]`, `/vendors/new` | Vendors | Unchanged; search entry points to Union |
| `/guests` | Guests › List | Tools grid and reminder leave |
| `/guests/[id]`, `/guests/new` | Guests › List | Unchanged |
| `/guests/groups`, `/guests/duplicates` | Guests › List | Reached from the list, not a tile |
| `/guests/forms`, `/guests/forms/[id]` | Guests › Invitation | Absorbs permissions |
| `/guests/permissions` | Guests › Invitation | Folded into the RSVP form; route redirects |
| `/guests/modules`, `/guests/page-content` | Guests › Invitation | Grouped |
| `/guests/sms-template`, `/guests/group-link` | Guests › Invitation › Sending | Grouped |
| `/guests/rsvp-form` | (redirect) | Already a redirect; keep |
| `/guests/seating`, `/guests/stays` | Guests › Placement | Grouped |
| `/plan` | Plan › Timeline | Sub-nav chips become segments |
| `/plan/budget`, `/plan/weekend` | Plan | Segments |
| `/plan/team` | Account › Team | Autonomy to Account › Union, activity to Today |
| `/account/wedding` | Account | Guest visibility and language to Guests › Invitation |
| `/account/settings` | (removed) | Connected accounts to Account › Union; route redirects |
| `/account/settings/notifications` | Account › Union | Grouped with latitude and connected accounts |

Moved routes keep a redirect, like `/guests/rsvp-form` does, so links already sent keep working.

## Phone and desktop

Phone is the main surface; desktop is where the big set-up jobs happen. Same structure, same screens, laid out for each.

**One URL per screen, on both.** Segments are routes (`/guests/invitation`, `/plan/budget`), so a link a co-organiser sends from a laptop opens the same place on a phone.

**Navigation**

| | Phone (< 960px) | Desktop (≥ 960px) |
| --- | --- | --- |
| Tabs | Bottom bar, five tabs, Union raised in the centre | Sidebar, five entries |
| Segments (Guests, Plan) | Tabs at the top of the screen | Sub-items under their entry in the sidebar |
| Union | Centre button opens the composer | Sidebar entry, plus an "Ask Union" field at the top of the sidebar and a keyboard shortcut |
| Account | Avatar in the header of each top-level page | Bottom of the sidebar (as today) |

**Width.** Today every desktop page is the phone column (max 620px) beside the sidebar, the seating floor plan included. Desktop uses the width only where the task gains from it:

- List and detail side by side: Guests (list, guest on the right), Vendors (board, conversation), Union requests. On phone the detail is its own screen.
- Two columns on Today: Needs you, and Activity.
- Wide canvas: Seating, Budget, Weekend. The form editor shows the guest's view next to it; on phone that preview is a toggle.
- Narrow column kept for Account and simple settings, where long lines hurt reading.

**Who does what where.**
- Phone: check, decide, reply. Approve a quote, nudge late guests, answer Union, look up a guest at the venue.
- Desktop: set up. Import the guest list, build forms, lay out tables, fill the budget.
- Everything stays doable on a phone. Heavy editors are built for desktop first and must still work on a phone: for seating, assign a guest to a table from a list rather than by dragging on the plan.
- No action hidden behind hover: phones have none.

**Tests.** `couple-*` specs already run on phone and desktop (`playwright.config.ts`); each step below checks both layouts.

## Open points

- **Latitude lives in two places on purpose**: the default in Account › Union, the override on each request. Risk: a couple sets "Auto" on one request and believes it is the default. The chip must say "for this request" and show the default next to it.
- **Guests has three segments**, the densest tab. Alternative: Placement becomes its own tab and Union moves out of the bar into a floating button. Not chosen because a sixth destination does not fit a phone tab bar.
- **Label of the centre tab**: "Union" says the brand, not the action. "Ask Union" is a candidate; worth a quick test.
- **Breakpoints**: one today (960px). Tablets in portrait get the phone layout. The side-by-side detail needs about 1100px or more; below that the detail stays its own screen. Thresholds are a first guess.
- No usage data backs this (tracking: #140). Checked 2026-11-29: there is no Google Tag Manager or Google Analytics in the code; the Contentsquare SDK is in the code but `NEXT_PUBLIC_CONTENTSQUARE_CLIENT_ID` is not set on Vercel, so it never loads (0 visits recorded); `@vercel/analytics` is mounted but Web Analytics is not enabled on the Vercel project. The structure comes from reading the code and the mission, not from watching a couple plan.

## Order of work

Each step ships alone, with its browser tests and its rows in `docs/testing/flows.md`; moved routes need their path updated in `e2e-prod/organiser.spec.ts`.

0. Turn tracking on (no code: set the Contentsquare ID on Vercel, enable Web Analytics), so the moves below can be measured.
1. Account avatar on every top-level page; language on phone; Account › Union section (latitude, connected accounts, notifications); remove Account › Settings.
2. Guests segments: List / Invitation / Placement; tools grid removed; permissions folded into the RSVP form; guest visibility and language moved from Your wedding.
3. Team to Account; activity to Today.
4. Today restructured around decisions and one feed (real guest items first, sample vendor items marked).
5. Union tab as the request hub, with per-request latitude; vendor search becomes its first request type.
6. Plan segments: Timeline / Budget / Weekend.
