/** The forms: their list (/guests/forms) and the builder of each (/guests/forms/[id]). */
export const forms = {
  title: "Forms",
  rsvpForm: "RSVP form",
  summary: (n: number, live: number) => `${n} form${n === 1 ? "" : "s"} · ${live} live now`,
  newForm: "+ New form",
  intro:
    "Ask in waves — RSVP now, the fiddly details later, a final headcount near the day. Each form opens and closes on its own schedule; open a form to change its dates.",
  status: { live: "Live", scheduled: "Scheduled", draft: "Draft", closed: "Closed" },
  schedule: {
    none: "Not scheduled yet",
    both: (opens: string, closes: string) => `Opens ${opens} · closes ${closes}`,
    opens: (opens: string) => `Opens ${opens} · no closing date`,
    closes: (closes: string) => `Closes ${closes}`,
    always: "Always open",
  },
  reconfirmation: {
    add: "Add an RSVP reconfirmation",
    body: 'A late "still coming?" nudge, close to the day — same RSVP block, its own schedule.',
    addButton: "+ Add",
    badge: "Reconfirmation",
    title: "RSVP reconfirmation",
    failed: "Couldn't create the reconfirmation form.",
    line: "Same replies as your RSVP, a later nudge",
  },
  loading: "Loading your forms…",
  empty: "No forms yet",
  emptyBody: "Start with a template or a blank form.",
  start: "Start a new form",
  startBody: "Begin from a template — you can tweak everything next.",
  createFailed: "Couldn't create the form.",
  stats: { coming: "Coming", maybe: "Maybe", declined: "Can't", waiting: "Waiting" },
  replyOnly: "Reply only",
  followUps: (n: number) => `${n} follow-up question${n === 1 ? "" : "s"}`,
  forEach: "answered for each attendee",
  questions: (n: number) => `${n} question${n === 1 ? "" : "s"}`,
  perPerson: "per person",
  notOpen: "not open yet",
  noAnswers: "no answers yet",
  answered: (n: number, total: number) => (total ? `${n} of ${total} answered` : `${n} answered`),
  templates: {
    details: { title: "Guest details", sub: "Meals, stays, travel & songs — once they know they're coming" },
    blank: { title: "Blank form", sub: "Start from scratch" },
  },

  builder: {
    form: "Form",
    notFound: "Couldn't find that form.",
    unsaved: "Unsaved changes",
    saved: "Saved",
    savedNote: "Saved.",
    saveChanges: "Save changes",
    saveFailed: "Couldn't save.",
    deleteAsk: (title: string) => `Delete "${title}"? This can't be undone.`,
    deleteFailed: "Couldn't delete.",
    deleting: "Deleting…",
    delete: "Delete this form",
    kinds: { single: "Single choice", multi: "Multiple choice", short: "Short text", comment: "Open comment" },
    addKinds: { single: "Single choice", multi: "Multiple choice", short: "Short text", comment: "Comment" },
    // Written into the form in the language being edited.
    newQuestion: "New question",
    option: (n: number) => `Option ${n}`,

    language: {
      kicker: "Guest language",
      writing: { before: "You're writing the ", after: " version. " },
      body: "Each guest reads the language you recorded for them, or the one their device asks for — and anything you leave blank falls back to Union's own wording in that language.",
      translating: "Translating…",
      translate: (language: string) => `Translate into ${language} →`,
      nothing: (language: string) => `Nothing to translate — every ${language} field is already written by hand.`,
      signedOut: "You're signed out.",
      empty: "The translator came back empty — nothing changed.",
      filled: (n: number, language: string) =>
        `Filled ${n} ${language} field${n === 1 ? "" : "s"}. They're marked "Auto" — read them, then save.`,
      failed: "Couldn't translate this form.",
      auto: "Auto",
      autoTitle: "Translated automatically — worth a read before you publish.",
    },

    settings: {
      kicker: "Organiser only · your own name for this form",
      hintCustom:
        "This name is how you find the form. Guests see the headline you write below — or this name, if you leave it blank.",
      hintRsvp: "The name and schedule are for you — guests never see them.",
      name: "Form name",
      namePlaceholder: "e.g. Guest details",
      when: "When it's open",
      opens: "Opens",
      closes: "Closes",
      whenHint:
        "Leave either blank for no limit. Come back here to shift the dates — there's no separate timeline to manage.",
    },

    heading: {
      kicker: "Form heading · what guests see",
      hint: "The heading guests read above the questions. Leave it blank and they see the form name instead — untranslated, as before.",
      title: (language: string) => `Heading guests see · ${language}`,
      line: (language: string) => `Supporting line · ${language}`,
      linePlaceholder: "Optional — a line of context under the heading",
    },

    asked: {
      kickerRsvp: "Questions after the reply",
      kickerCustom: "What guests see",
      hintRsvp:
        "Add only what you need. Guests answer these questions for themselves and for each partner or child who is coming.",
      hintCustom: "Every question is yours to shape — title, type, required or not, and its choices.",
      type: "Question type",
      up: "Move up",
      down: "Move down",
      required: "Required",
      titlePlaceholder: (language: string) => `Question title (${language})`,
      removeOption: "Remove",
      addOption: "+ Add option",
      longAnswer: "Guests type a long-form answer here.",
      shortAnswer: "Guests type a short answer here.",
      remove: "Remove question",
      add: "+ Add a question",
      ideas: "Ready-made questions",
      ideasIntro: "Or a ready-made one, in French and English:",
    },

    access: {
      kicker: "Access & rights",
      hint: "Who can reach this form, and what they're allowed to do once they're in it.",
      published: "Published",
      draft: "Draft — hidden from guests",
      draftHint: "Drafts never reach guests, whatever the schedule says.",
      perPersonLabel: "Guests answer for relatives",
      perPerson: "One response per person",
      perInvitation: "One response per invitation",
      perPersonHint:
        "The invitation holder completes this form for themselves and for each partner or child they're bringing.",
      perInvitationHint: "The invitation holder submits one set of answers for the whole group.",
    },

    maybe: {
      title: "A “maybe” answer",
      body: "With this on, guests get a third reply for “I don't know yet” instead of having to guess. You see those guests as their own count, so your headcount reads as a range rather than one number you can't trust.",
      allow: "Guests may answer “maybe”",
      on: {
        before: "Reword the button above, under the RSVP block. A late ",
        link: "reconfirmation form",
        after: " is the usual way to turn maybes into firm answers near the day.",
      },
      off: "Turning this off stops new “maybe” replies. It never rewrites ones already given — those guests stay as maybes until they answer again, since converting them would invent a commitment they never made.",
    },

    wording: {
      kickerPrimary: "RSVP block · what guests see",
      kickerReconfirmation: "Reconfirmation block · what guests see",
      hintThree:
        "Reword the headline and the three reply buttons, and put them in your order (arrows) — the reply itself (and everything it triggers) stays wired to the real RSVP.",
      hintTwo:
        "Reword the headline and the two reply buttons, and put them in your order (arrows) — the reply itself (and everything it triggers) stays wired to the real RSVP.",
      hintReconfirmation: "Reword the framing for this late check-in. It reuses the main RSVP's reply buttons.",
      headline: (language: string) => `Headline guests see · ${language}`,
      line: (language: string) => `Supporting line · ${language}`,
      attending: (language: string) =>
        `Label on the button meaning “coming” · ${language} — locked to that meaning, only this text is yours`,
      maybe: (language: string) =>
        `Label on the button meaning “not sure yet” · ${language} — locked to that meaning, only this text is yours`,
      declined: (language: string) =>
        `Label on the button meaning “not coming” · ${language} — locked to that meaning, only this text is yours`,
      place: (answer: string) => `Place of the answer “${answer}”`,
      order: "Order of the answers",
      preview: (language: string) => `Preview · what a ${language} guest reads`,
    },

    email: {
      kicker: "Also asked before the reply · not editable",
      title: "Their email",
      body: "Only for guests you have no email for, whatever your group link settings: required when they open their invitation from the group link, optional from their personal link. They confirm it before it's saved, and only you can change it afterwards. A guest who gave it sees it again, masked, when they come back to their reply.",
      see: "See the RSVP as a guest",
    },

    extra: {
      title: "Extra guests",
      body: {
        before: "Letting a guest add a partner or children from their RSVP depends on ",
        strong: "both",
        after: " of these — the wedding-wide default below, and that guest's own rights not overriding it.",
      },
      partner: "Guests may add a partner by default",
      children: "Guests may add children by default",
      perGuest: "Children per guest",
      noCap: "No cap — a guest can add as many children as they need",
      capAt: "Cap at",
      capAfter: "children per guest",
      capLabel: "Most children per guest",
      capPlaceholder: "e.g. 3",
      capInvalid: "Enter a whole number of children (0 or more), or pick “No cap”.",
      saveCap: "Save the cap",
      exception:
        "To make an exception for one guest, open their page: look for “Can add a partner from their RSVP” and “Can add children from their RSVP”.",
    },
  },
};

export type FormsDictionary = typeof forms;
