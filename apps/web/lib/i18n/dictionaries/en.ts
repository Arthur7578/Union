import { seating } from "./seating.en";

// English is the source of truth. Every other locale is typed against
// `Dictionary = typeof en`, so `npm run typecheck` fails if a key is
// added here without a corresponding translation elsewhere — that's how
// French stays in lockstep with the app as it evolves.

export const en = {
  // Language display + switcher
  lang: {
    en: "English",
    fr: "Français",
    switchTo: "Language",
  },

  // Common actions and states
  common: {
    loading: "Loading…",
    oneMoment: "One moment…",
    back: "Back",
    backHome: "← Back to home",
    save: "Save",
    saving: "Saving…",
    cancel: "Cancel",
    retry: "Try again",
    edit: "Edit",
    delete: "Delete",
    add: "Add",
    open: "Open",
    close: "Close",
    signOut: "Sign out",
    signIn: "Sign in",
    signingOut: "Signing out…",
    yes: "Yes",
    no: "No",
    error: "Something went wrong.",
    sample: "Sample",
    live: "Live",
    demo: "Demo data",
    demoNotice:
      "This screen shows sample content — not your real wedding data. It's a preview of a feature that isn't wired to the backend yet.",
    handle: "Handle",
    invite: "Invite",
    adding: "Adding…",
    phoneCountry: "Country",
    phoneChooseCountry: "Choose a country",
    phoneCountryMissing:
      "Country not set. Choose one so this number can be recognised reliably.",
    phoneInvalid: "Check this number. It doesn't look complete.",
  },

  // Landing page
  landing: {
    kicker: "The AI wedding negotiator",
    tagline:
      "The AI that doesn't just help you plan the wedding — it negotiates with vendors, closes the deals, and keeps everything calmly under control.",
    getStarted: "Get started",
    signIn: "Sign in",
    openUnion: "Open Union →",
    rsvpHint: "Here to RSVP? Use the personal invitation link the couple sent you.",
  },

  // Sign-in flow
  signIn: {
    title: "Union",
    subEmail: "Sign in with your email — we'll send you an 8-digit code.",
    subCode: (email: string) => `Enter the 8-digit code we sent to ${email}.`,
    emailLabel: "Email address",
    emailPlaceholder: "you@example.com",
    codeLabel: "8-digit code",
    codePlaceholder: "12345678",
    sending: "Sending…",
    sendCode: "Email me a code",
    verifying: "Verifying…",
    submit: "Sign in",
    useDifferentEmail: "Use a different email",
    resend: "Resend code",
    errSend: "Couldn't send the code.",
    errVerify: "That code didn't work — try again.",
    errSignOut: "Couldn't sign you out.",
    checking: "Checking your sign-in…",
    alreadyTitle: "You're already signed in",
    alreadySubWithEmail: (email: string) =>
      `Signed in as ${email}. Head into Union — or sign out to use a different email.`,
    alreadySubNoEmail:
      "You're signed in. Head into Union — or sign out to use a different email.",
    continue: "Continue to Union",
    signOutAndSwitch: "Sign out and use a different email",
  },

  // Onboarding
  onboarding: {
    title: "Let's set up your wedding",
    sub: "Just the basics — you can change any of this later.",
    yourName: "Your name",
    partnerName: "Partner's name",
    weddingDate: "Wedding date",
    weddingDateHint: "Over several days? Add the other days to your programme later.",
    firstMomentTitle: "Ceremony",
    venue: "Venue (if you have one)",
    saving: "Setting up…",
    submit: "Start planning",
    errSave: "Couldn't save. Try again.",
    yourNamePlaceholder: "Maya",
    partnerNamePlaceholder: "Daniel",
    venuePlaceholder: "Wildflower Barn",
  },

  weddingPicker: {
    title: "Which wedding are you planning?",
    sub: "Choose the wedding you want to open. You can switch again from Account.",
    loading: "Finding your weddings…",
    untitled: "Wedding",
    owner: "Owned by you",
    coOrganiser: "Co-organiser",
    differentAccount: "Sign out and use a different account",
    invitedUnavailable:
      "This invitation could not be opened yet. The wedding was not available to this account, so Union did not send you to a different wedding.",
  },

  invitation: {
    loading: "Opening your invitation…",
    kicker: "Planning invitation",
    title: (couple: string) =>
      `You're invited to help plan the wedding of ${couple}`,
    sub: "Join the organisers in Union to plan this wedding together.",
    invitedWedding: "Your invitation",
    openInvited: "Start planning this wedding",
    otherTitle: "Your other weddings",
    otherSub:
      "You can open another wedding instead. Your invitation will remain available until you choose.",
    openOther: "Open this wedding",
    unavailableTitle: "This invitation isn't available yet",
    unavailableBody:
      "Union couldn't open the invited wedding for this account. You can choose another available wedding or sign in with a different account.",
    signedInAs: (email: string) => `Signed in as ${email}`,
    differentAccount: "Sign out and use a different account",
  },

  // Today page
  today: {
    goodMorning: (name: string) => `Good morning, ${name}.`,
    onTrack: "On track",
    daysToGo: "days to go",
    setYourDate: "set your date",
    dateTBD: "Date to be set",
    countdown: (days: number) => (days === 1 ? "1 day to go" : `${days} days to go`),
    inviteTeam: "Invite",
    handlingLead: {
      before: "Union is handling",
      strong: (n: number) =>
        n === 1 ? "one thing" : `${["no", "one", "two", "three", "four", "five"][n] ?? n} things`,
      after: "for you right now.",
    },
    needsYou: "Needs you today",
    guestTasks: "About your guests",
    vendorTasks: "About your vendors",
    approveFlorist: "Approve the florist's final quote",
    floristBody: {
      before: "Union negotiated The Wild Stem down to",
      priceHighlight: "$3,300",
      middle: " — ",
      savings: "$540 under",
      end: " your florals budget, same garden-style arrangements you loved.",
    },
    approve: "Approve",
    review: "Review",
    unionWorking: "Union is working on",
    activity: "Activity",
    activityError: "Couldn't load the activity.",
    venueDepositPaid: "Venue deposit paid — it's yours",
    venueDepositMeta: (venue: string, name: string) =>
      `${venue} · approved by ${name} · 2 days ago`,
    glance: "At a glance",
    glanceConfirmed: (n: number) => (n === 1 ? "1 guest confirmed" : `${n} guests confirmed`),
    glanceCommitted: (amount: string) => `${amount} committed`,
    openingUnion: "Opening Union…",
  },

  // Bottom tab / sidebar labels
  nav: {
    label: "Main",
    plan: "Plan",
    budget: "Budget",
    union: "Union",
    guests: "Guests",
    you: "You",
  },

  // The sections at the top of the Plan and Budget tabs
  sections: {
    label: "Sections",
    today: "Today",
    comingUp: "Coming up",
    weekend: "Weekend",
    budgetLines: "By line",
    vendors: "Vendors",
  },

  // Guests
  seating,

  guests: {
    title: "Guests",
    kicker: "invited",
    kickerFallback: "Guest list",
    add: "Add a guest",
    addShort: "Add",
    empty: "No guests yet — add your first invitation.",
    noGuestsTitle: "No guests yet",
    noGuestsBody: "Add the first person you're inviting to get started.",
    noMatches: "No matching guests.",
    searchPlaceholder: "Search by name, email, group…",
    filterAll: "All",
    filterComing: "Coming",
    filterMaybe: "Maybe",
    filterWaiting: "Waiting",
    filterCant: "Can't",
    headcountRange: (firm: number, ceiling: number) =>
      `Plan for ${firm}–${ceiling}: ${firm} confirmed, up to ${ceiling} if every maybe comes.`,
    loadingList: "Loading your guests…",
    planningTools: "Planning tools",
    tools: {
      groupsLabel: "Groups & roles",
      groupsSub: "Colour-code your list",
      seatingLabel: "Seating plan",
      seatingSub: "Who sits where at the meal",
      ceremonyLabel: "Ceremony",
      ceremonySub: "Rows, chairs and reserved seats",
      staysLabel: "Stays & travel",
      staysSub: "Where guests sleep, night by night",
      cateringLabel: "Caterer & export",
      cateringSub: "Headcount, children and dietary needs; the list as a spreadsheet",
      formsLabel: "Forms",
      formsSub: "RSVP, and any forms you add",
      smsTemplateLabel: "SMS template",
      smsTemplateSub: "Sender + invite copy",
      fairePartLabel: "Invitation card",
      fairePartSub: "The text of the card",
      groupLinkLabel: "Group link",
      groupLinkSub: "One link for a WhatsApp group",
      modulesLabel: "Guest experience",
      modulesSub: "The parts of your guest page",
      pageContentLabel: "Guest page content",
      pageContentSub: "Your word, programme, questions",
      duplicatesLabel: "Duplicates",
      duplicatesSub: "Merge co-parents' kids",
      guestViewLabel: "Venue & language",
      guestViewSub: "What guests see of the venue, and the language they read",
    },
    guestView: {
      title: "Venue & language",
      sub: "What your guests see of the venue, and the language their invitation is written in.",
      back: "Back to Invitation",
      venueHeading: "What guests see of the venue",
      addressFrom: "The address, from Your wedding",
      noAddress: "No address yet.",
      editAddress: "Edit the address",
      fixAddress: "Complete the address in Your wedding",
      languageHeading: "Language guests read",
      save: "Save",
      saved: "Saved.",
    },
    newGuest: {
      back: "Back to the list",
      age: "Age (optional)",
      agePlaceholder: "e.g. 6",
      ageHint: "Helps with meal / bed choices. Leave blank if unknown.",
      partner: "Partner (optional)",
      partnerHint: "Linked partners can register / edit each other from their invite.",
      partnerSearch: "Type a name to search or add a partner…",
      parents: "Parents (optional)",
      parentsHint: "Pick or type each parent — e.g. mother, step-father. They can each manage this person from their own invite.",
      parentsSearch: "Type a name to search or add a parent…",
      children: "Children (optional)",
      childrenHint: "Pick or type each child. This guest becomes their parent.",
      childrenSearch: "Type a name to search or add a child…",
      childAge: "Age (optional — helps with meal / bed)",
      newDraft: "New — fill in what you know",
      remove: (name: string) => `Remove ${name}`,
    },
    record: {
      notFound: "Guest not found",
      back: "Back to the list",
      status: { attending: "Attending", maybe: "Not sure yet", declined: "Can't make it", pending: "Awaiting reply" },
      age: {
        label: "Age",
        yearsOld: (n: number) => (n === 1 ? "1 year old" : `${n} years old`),
        edit: "Edit age",
        add: "+ Add age (only if it affects meal or bed)",
        saveError: "Couldn't save age.",
      },
      invite: {
        title: "Invitation link",
        copy: "Copy link",
        copied: "Copied!",
        email: "Email invite",
        sms: "SMS invite",
        noPhone: "To send an SMS invite, add a phone number for this guest in the details section below.",
        noSender: "To send an SMS invite, set up your SMS sender number in the SMS Template settings first.",
        openSms: "Open SMS Template settings",
        smsSent: (to: string) => `SMS sent to ${to}.`,
        signedOut: "You're signed out.",
        smsError: "Couldn't send the SMS.",
        lastReminder: (date: string) => `Last reminder sent ${date}`,
        emailSubject: (couple: string) => `You're invited — RSVP for ${couple}`,
        emailBody: (first: string, url: string, couple: string) =>
          `Hi ${first},\n\nWe'd love for you to celebrate with us. Your RSVP link:\n${url}\n\nWith love,\n${couple}`,
        us: "us",
      },
      sms: {
        title: "Send SMS invite",
        lead: "Review and tweak the message. Edits here don't overwrite your template — they only apply to this send.",
        to: "To",
        from: "From",
        message: "Message",
        chars: (n: number) => (n === 1 ? "1 character" : `${n} characters`),
        segments: (n: number, encoding: string) => `${n} SMS · ${encoding}`,
        cancel: "Cancel",
        send: "Confirm send",
        sending: "Sending…",
      },
      rsvp: {
        title: "RSVP",
        lead: (name: string) => `Record what ${name} told you — this counts toward your headcount immediately.`,
        reconfirmation: "Reconfirmation answers",
        noAnswer: "No answer",
        answeredFor: "Answered for",
        aRelative: "a relative",
        legacyDiet: "Dietary restrictions or allergies",
        legacyNote: "A note from them",
        record: "Record RSVP",
        saving: "Saving…",
        clear: "Clear",
        recorded: "RSVP recorded.",
        cleared: "RSVP cleared.",
        recordError: "Couldn't record RSVP.",
        clearError: "Couldn't clear RSVP.",
      },
      forms: {
        title: "Form answers",
        loading: "Loading answers…",
        none: "No additional forms yet.",
        yourForms: "Your forms",
        loadError: "Couldn't load form answers.",
        status: { live: "Live", scheduled: "Scheduled", closed: "Closed", draft: "Draft" },
        answered: (n: number, total: number) => `${n} of ${total} answered`,
        notSent: "Not sent yet",
        noAnswerYet: "No answer yet",
        perPerson: "asked per person",
        noQuestions: "They replied, but this form has no questions.",
        leftBlank: "Left blank",
        notAnswered: (name: string) => `${name} hasn't answered this one yet.`,
        closedNoAnswer: "This form closed without an answer from them.",
        hidden: "Guests can't see this form yet.",
      },
      links: {
        title: "Relationships",
        none: "No linked guests yet.",
        partner: "Partner",
        child: "Child",
        parent: "Parent",
        removeLink: (name: string) => `Remove link to ${name}`,
        hasPartner: "This guest already has a partner. Remove that link before adding another.",
        addPartner: "Add a partner",
        addChild: "Add a child",
        addParent: "Add a parent",
        searchPartner: "Type a name to search or add a partner…",
        searchChild: "Type a name to search or add a child…",
        searchParent: "Type a name to search or add a parent…",
        savePartner: "Add partner",
        saveChild: "Add child",
        saveParent: "Add parent",
        childAge: "Age (optional — helps with meal / bed)",
        adding: "Adding…",
        cancel: "Cancel",
        loadError: "Couldn't load links.",
        linkError: "Couldn't link them.",
        addError: "Couldn't add them.",
        removeError: "Couldn't remove link.",
      },
      details: {
        title: "Details",
        firstName: "First name",
        lastName: "Last name",
        email: "Email",
        phone: "Phone",
        canAddPartner: "Can add a partner from their RSVP",
        canAddKids: "Can add children from their RSVP",
        inherit: "Inherit wedding default",
        yes: "Yes",
        no: "No",
        groups: "Groups",
        role: "Role in the wedding",
        rolePlaceholder: "Maid of honor, officiant…",
        /** Languages as named inside a sentence. */
        languageInSentence: { en: "English", fr: "French" } as Record<"en" | "fr", string>,
        language: "Language override",
        languageNone: (lang: string) => `— None · their browser, then ${lang} —`,
        languageHint: (lang: string) =>
          `Only for a guest whose language you know better than their device does. Left as None, their invitation opens in whatever their browser asks for, and falls back to ${lang} — your wedding's language, changed in Your wedding.`,
        guestChose: (name: string, lang: string) =>
          `${name} switched to ${lang} in their invitation. That's what they see, whatever you set here.`,
        room: "Room block",
        none: "— None —",
        table: "Seating table",
        unassigned: "— Unassigned —",
        notes: "Notes (private to you)",
        notesPlaceholder: "Plus-one confirmed on the phone, allergic to shellfish, etc.",
        save: "Save changes",
        saving: "Saving…",
        saved: "Saved.",
        saveError: "Couldn't save.",
        remove: "Remove guest",
        removeConfirm: (name: string) => `Remove ${name} from your guest list?`,
        removeError: "Couldn't remove.",
      },
    },
    importList: {
      title: "Import guests",
      back: "Back to the list",
      lead: "Paste your list, or pick a CSV file. Union reads names, emails and phones; nothing is added until you check and confirm.",
      pasteLabel: "Paste your list",
      pasteHint: "One guest per line: their name, then an email and a phone if you have them. From Notes, WhatsApp or a spreadsheet.",
      pastePlaceholder: "Léa Martin, lea@example.com\nHugo Roy, 06 12 34 56 78\nInès Petit",
      fileLabel: "Or pick a CSV file",
      fileHint: "From Excel, Numbers or Google Sheets: save or download the sheet as CSV. A first row naming the columns (First name, Last name, Email, Phone, Group) helps.",
      fileError: "Couldn't read that file. Save it as CSV and try again.",
      phoneCountryLabel: "Phone numbers without a + code are from",
      phoneCountryHint: "A guest from elsewhere: write their number with its code (+44…) in the list.",
      previewTitle: (n: number): string => (n === 1 ? "1 guest found" : `${n} guests found`),
      alreadyListed: "Already on your list?",
      include: (name: string) => `Add ${name}`,
      skippedTitle: (n: number): string =>
        n === 1 ? "1 line skipped: no name found" : `${n} lines skipped: no name found`,
      line: (n: number) => `Line ${n}`,
      add: (n: number): string => (n === 1 ? "Add 1 guest" : `Add ${n} guests`),
      adding: (done: number, total: number) => `Adding ${done} of ${total}…`,
      added: (n: number): string => (n === 1 ? "1 guest added." : `${n} guests added.`),
      failed: (n: number): string =>
        n === 1
          ? "1 guest couldn't be added. They're still in the box: check the line and try again."
          : `${n} guests couldn't be added. They're still in the box: check the lines and try again.`,
      seeList: "See the list",
      fromNew: "Many guests? Import a list",
      emptyCta: "Import a list",
    },
    catering: {
      title: "Caterer & export",
      back: "Back to Hosting",
      lead: "What your caterer asks for, from your guests' replies so far.",
      headcountTitle: "Headcount",
      coming: "Coming",
      maybe: "Maybe",
      children: "Children under 18",
      ageUnknown: (n: number): string =>
        n === 1
          ? "1 guest coming has no age on file, so isn't counted as a child or an adult."
          : `${n} guests coming have no age on file, so aren't counted as children or adults.`,
      dietsTitle: "Dietary needs",
      dietsEmpty: "No guest coming has mentioned a dietary need yet.",
      dietsCount: (n: number): string => (n === 1 ? "1 guest" : `${n} guests`),
      maybeTag: "Maybe",
      exportTitle: "The guest list as a spreadsheet",
      exportBody: "Every guest with their contact details, groups, reply, table and dietary needs. Opens in Excel, Numbers or Google Sheets.",
      exportButton: "Download the list (CSV)",
      fileName: "guest-list",
      loadError: "Couldn't load the replies. Try again.",
      csv: {
        firstName: "First name",
        lastName: "Last name",
        email: "Email",
        phone: "Phone",
        groups: "Groups",
        role: "Role",
        reply: "Reply",
        age: "Age",
        table: "Table",
        diet: "Dietary needs",
      },
    },
    hub: {
      replyBar: "Replies so far",
      find: "Find a guest",
      findPlaceholder: "Find a guest by name, email or group",
      stageSending: "Sending it",
      replied: { attending: "Coming", maybe: "Maybe", declined: "Can't come", pending: "Waiting" },
      listTitle: "Guest list",
      shareLink: "Share the group link",
      segList: "List",
      segInvitation: "Invitation",
      segHosting: "Hosting",
      segHostingTitle: "Where they sit and where they sleep",
      whatGuestsSee: "What your guests see",
      headcountLine: (invited: number, coming: number): string =>
        `${invited} invited · ${coming} coming`,
      manageGroups: "Manage groups & roles",
      nudgeTitle: (n: number) =>
        n === 1 ? "1 guest hasn't replied yet" : `${n} guests haven't replied yet`,
      nudgeBody: (n: number) =>
        n === 1
          ? "Write to them: your mail app opens with their address in Bcc."
          : `Write to the ${n} who have an email: your mail app opens with them in Bcc.`,
      nudgeRecent: (days: number) =>
        days === 0
          ? "You nudged them today. Give them a few days."
          : `You nudged them ${days === 1 ? "yesterday" : `${days} days ago`}. Give them a few days.`,
      nudgeButton: (n: number) => `Nudge ${n}`,
      nudgeBatch: (from: number, to: number) => `Nudge ${from}–${to}`,
      nudgeSplit: (n: number): string =>
        `That's a lot of addresses for one email: they go out in ${n} emails, so no mail app leaves anyone out.`,
      nudgeAgain: "Nudge again",
      nudgeConfirm: "Sent? Note them as nudged, to keep track of who you've reminded.",
      nudgeConfirmYes: "Note as nudged",
      nudgeConfirmNo: "Not now",
      nudgeNoted: (n: number) =>
        n === 1 ? "Noted: 1 guest nudged today." : `Noted: ${n} guests nudged today.`,
      noEmailTitle: (n: number) =>
        n === 1 ? "1 waiting guest has no email" : `${n} waiting guests have no email`,
      noEmailBody: (n: number): string =>
        n === 1
          ? "Send them their link by text or WhatsApp from their page."
          : "Send them their link by text or WhatsApp from their pages.",
      duplicatesTitle: (n: number) => (n === 1 ? "1 possible duplicate" : `${n} possible duplicates`),
      duplicatesBody: "Two entries may be the same person. Check before invitations go out.",
      unseatedTitle: (n: number) =>
        n === 1 ? "1 guest coming has no seat" : `${n} guests coming have no seat`,
      unseatedBody: "Give them a table on the seating plan.",
      maybeTitle: (n: number) => (n === 1 ? "1 guest is still unsure" : `${n} guests are still unsure`),
      seeThem: "See them",
      review: "Review",
      openSeating: "Open the seating plan",
      noEmail: "No email: send their link",
      noEmailFilter: "No email",
      clearFilter: "remove filter",
      groupFilter: "Show one group",
      allGroups: "All groups",
      openedNoReply: "Opened the invitation, no reply yet",
      openedSplit: (opened: number, notOpened: number): string =>
        `${opened} opened their invitation · ${notOpened} ${notOpened === 1 ? "hasn't" : "haven't"} yet`,
      nudgedAgo: (days: number) =>
        days === 0 ? "Nudged today" : days === 1 ? "Nudged yesterday" : `Nudged ${days} days ago`,
      unseatedMeta: (n: number) => (n === 1 ? "1 without a seat" : `${n} without a seat`),
    },
    modules: {
      title: "Your guest page",
      subtitle:
        "Each guest opens their link on the faire-part, then finds the parts you turn on here, then replies. With everything off: the faire-part and the reply.",
      openingLabel: "Opening",
      openingTitle: "The faire-part in its envelope",
      openingSub: "The guest's name, your names, the date and the place. The back of the card opens the rest.",
      always: "Always",
      partsLabel: "The rest of the page",
      replyLabel: "To finish",
      replyTitle: "Your reply",
      replySub: "The RSVP card, the \u201cReply\u201d button fixed at the bottom and your other forms.",
      parts: {
        word: { label: "Our word", sub: "Your text and the countdown" },
        weekend: { label: "The programme", sub: "The moments, day by day, to add to a calendar" },
        venue: { label: "The venue and getting there", sub: "The venue, train, plane, car, shuttle, where to stay" },
        travel: { label: "Travel & board", sub: "Carpooling and travel companions between guests." },
        dress: { label: "What to wear", sub: "Dress code and palette" },
        faq: { label: "Questions", sub: "Your frequent questions" },
      },
      travelSample: "Activated · shows sample trips for now",
      ready: "Ready",
      empty: "Empty · hidden from your guests",
      activated: "Activated",
      deactivated: "Deactivated",
      edit: "Edit",
      saveError: "Couldn't save your settings.",
      save: "Save",
      saving: "Saving…",
      saved: "Saved",
      previewNote:
        "Guests see the parts that are on, in this order. A part that is on but empty is not shown.",
      previewAsGuest: "See as a guest",
      templateLabel: "The page's look",
      templateLead: "Guests see the page in the look you pick. Try each one as a guest before choosing.",
      templates: {
        classic: { label: "Faire-part", sub: "The envelope opens on the invitation, then the page." },
        medallion: { label: "Medallion", sub: "Margot's design: the date forms, the medallion turns, the car drives the weekend's road." },
        carton: { label: "Card", sub: "Margot's design: the date, your photo that turns into the invitation card, then the car along the weekend." },
      },
      templatePreview: "Try it",
      templateSaved: "Look saved: guests see it now.",
      templateError: "The look could not be saved. Try again.",
      paperLabel: "Paper (on trial)",
      paperLead: "Two papers for the Faire-part look. Compare them as a guest; nothing is saved, guests see the fine grain for now.",
      papers: {
        grain: { label: "Fine grain", sub: "Today's paper: a light, even speckle." },
        cotton: { label: "Cotton board", sub: "Felted cotton lit from above, like a letterpress card." },
      },
      previewBar: "Preview",
      previewNothingSaved: "nothing is saved",
      previewClose: "Close the preview",
      previewCloseShort: "Close",
      previewGuestName: "Sam",
      previewNoGuest: "Add at least one guest to see your page as they will.",
      previewError: "Couldn't load the preview.",
      replyOpen: (date: string | null) => (date ? `Open · replies through ${date}` : "Open"),
      replyClosed: (date: string) => `Closed since ${date}: your guests can no longer reply`,
      replyScheduled: (date: string) => `Opens on ${date}: your guests can't reply yet`,
      replyDraft: "Not published: your guests don't see the RSVP card",
      replyEditDates: "Edit the dates",
      previewRsvpClosed: (date: string) =>
        `Replies closed on ${date}: your guests see the RSVP card but can't reply.`,
      previewRsvpScheduled: (date: string) =>
        `Replies open on ${date}: until then, your guests see the RSVP card but can't reply.`,
      previewRsvpDraft: "The RSVP form isn't published: your guests don't see the RSVP card.",
    },
    pageContent: {
      title: "Guest page content",
      subtitle:
        "What you write for your guests: your word, the programme, how to get there, the dress code and your questions. Saving shows it to your guests straight away.",
      writingIn: "Writing in",
      fromSettingsTitle: "Already known, nothing to type",
      fromSettingsLead: "Your guests see these from where they already live. Change them there and they change everywhere.",
      fromWedding: "wedding settings",
      fromStays: "Stays",
      fromRsvp: "RSVP form",
      names: "Your names",
      date: "Date",
      venue: "Venue",
      address: "Address",
      deadline: "Reply by",
      stays: "Where to stay",
      notSet: "Not set yet",
      noDeadline: "No deadline",
      staysCount: (n: number) => (n === 1 ? "1 place" : `${n} places`),
      edit: "Edit",
      welcomeTitle: "Your word",
      welcomeLead: "Why this wedding, who you are. Leave a blank line between paragraphs. Signed with your names.",
      welcomeLabel: "Your word to your guests",
      welcomePlaceholder: "Eight years ago, we met around a table too small for everyone…",
      weekendTitle: "The programme",
      weekendLead: "Each moment has its date. Your wedding runs from the first moment's day to the last: that is the date your guests see on the invitation and the page.",
      programmeRange: (range: string) => `Your guests see: ${range}`,
      dayLabel: "Day",
      timeLabel: "Time",
      momentTitleLabel: "What",
      momentTitlePlaceholder: "The ceremony",
      placeLabel: "Where",
      placePlaceholder: "Under the olive trees",
      noteLabel: "Detail",
      notePlaceholder: "Flat shoes recommended",
      addMoment: "+ Add a moment",
      iconLabel: "Drawing",
      iconAuto: "Guess from the title",
      iconHint: "Shown by the Medallion and Card looks, along the weekend.",
      icons: { petanque: "Pétanque", sunrise: "Sunrise", rings: "Rings", cocktail: "Cocktail", dinner: "Dinner", gift: "Gift", party: "Party", brunch: "Brunch" },
      medallionTitle: "For the Medallion and Card looks",
      medallionLead: "What only these two looks show. The Faire-part page ignores it.",
      coverPhoto: "Your photo, in the oval",
      coverPhotoHint: "A portrait of the two of you works best.",
      venuePhoto: "The venue's photo",
      venuePhotoHint: "Shown with the venue. With the Card look, nothing shows without a photo.",
      defaultPainting: "By default: Margot's painting",
      yourPhoto: "Your photo",
      noPhoto: "No photo",
      removePhoto: "Remove the photo",
      useDefault: "Back to Margot's painting",
      emptyHidden: "Guests see nothing here while it is empty.",
      choosePhoto: "Choose a photo",
      replacePhoto: "Replace",
      photoUploading: "Sending…",
      photoType: "JPEG, PNG or WebP only.",
      photoSize: "6 MB at most.",
      photoError: "The photo could not be sent. Try again.",
      venueIntro: "A line about the venue",
      venueIntroPlaceholder: "Three days among the olive trees, just the two of us… and you.",
      venueFacts: "About the venue",
      venueFactsHint: (max: number) => `Up to ${max}, each with a title.`,
      dressLooks: "Looks",
      dressLooksHint: (max: number) => `Up to ${max}, e.g. "For her", "For him".`,
      dressMore: "More ideas (folded)",
      itemTitle: "Title",
      itemText: "Text",
      addFact: "+ Add a fact",
      addLook: "+ Add a look",
      removeItem: "Remove",
      removeMoment: "Remove this moment",
      noMoments: "No moments yet. Your guests see the venue and the stays only.",
      momentTitleMissing: "Every moment needs a title.",
      momentDayMissing: "Every moment needs a day.",
      travelTitle: "Getting there",
      travelLead: "A line or two per way of coming. Leave empty what doesn't apply.",
      train: "By train",
      trainPlaceholder: "Avignon TGV station, then 45 min by car.",
      plane: "By plane",
      planePlaceholder: "Marseille Provence, 1 h 10 away.",
      car: "By car",
      carPlaceholder: "Free parking on site.",
      shuttle: "The shuttle",
      shuttleHint: "Only shown to guests who said yes.",
      shuttlePlaceholder: "Leaves Avignon TGV at 3 pm, back to the hotels from 1 am.",
      dressTitle: "Dress code",
      dressLead: "What to wear, and your colours.",
      dressCode: "Dress code",
      dressCodePlaceholder: "Garden chic",
      dressText: "In a few words",
      dressTextPlaceholder: "Linen, soft colours, shoes that like grass.",
      dressNote: "One last line",
      dressNotePlaceholder: "White is for the bride.",
      palette: "Palette",
      paletteHint: (max: number) => `Up to ${max} colours. Shows under what to wear, on the wedding page.`,
      colourName: "Colour name",
      colourValue: "Colour",
      addColour: "+ Add a colour",
      removeColour: "Remove this colour",
      faqTitle: "Questions",
      faqLead: "The questions you get asked most, in the order guests should read them.",
      question: "Question",
      answer: "Answer",
      addQuestion: "+ Add a question",
      removeQuestion: "Remove this question",
      moveUp: "Move up",
      suggestions: "Suggestions from your settings",
      suggestChildren: "Are children invited?",
      suggestChildrenQuestion: { fr: "Les enfants sont-ils invités ?", en: "Are children invited?" },
      suggestContact: "Who do I contact?",
      suggestContactQuestion: { fr: "Qui contacter ?", en: "Who do I contact?" },
      suggestedFrom: "Pre-filled from your settings. You can reword it.",
      faqIncomplete: "Every question needs a question and an answer.",
      noQuestions: "No questions yet.",
      save: "Save",
      saving: "Saving…",
      saved: "Saved · your guests see it now",
      saveError: "Couldn't save. Try again.",
      loadError: "Couldn't load your guest page.",
    },
    guestList: "Guest list",
    reminderNoEmail: {
      before: "",
      strong: (n: number) => String(n),
      after:
        " guests still haven't RSVP'd. Add an email to nudge them, or copy their invite link from the guest page.",
    },
    sendNudge: "Send a nudge",
    opening: "Opening…",
    reminderSummary: (n: number) =>
      n === 1
        ? "Opened your email app with 1 recipient."
        : `Opened your email app with ${n} recipients.`,
    reminderFail: "Couldn't send reminders.",
    emailSubject: (couple: string) => `A gentle nudge — RSVP for ${couple}`,
    emailBody: {
      hello: "Hi there,",
      lead: "Just a friendly note — we'd love to know if you can join us",
      singleLink: (url: string) => `\nHere's your invitation link: ${url}\n`,
      multipleLinks: (url: string) =>
        `\nTo find your invitation, open ${url} and type your first name.\n`,
      thanks: "Thank you!",
    },
    theCouple: "the couple",

    // Add guest form
    addTitle: "Add a guest",
    addSubtitle: "They'll be added to your list",
    fields: {
      firstName: "First name",
      lastName: "Last name",
      email: "Email (for their invite)",
      phone: "Phone",
      group: "Groups (optional)",
      role: "Role in the wedding (optional)",
      notes: "Notes (private to you)",
    },
    placeholders: {
      firstName: "Priya",
      lastName: "Shah",
      email: "priya@example.com",
      phone: "+1 555 123 4567",
      group: "College friends",
      role: "Maid of honor, officiant…",
      notes: "Plus-one confirmed on the phone, allergic to shellfish…",
    },
    tie: {
      label: "Family tie to the couple",
      hint: "Used to suggest who sits near the couple. What they do at the wedding goes in their role.",
      none: "None",
      partner: (i: number) => `Partner ${i}`,
      both: (a: string, b: string) => `${a} and ${b}`,
      of: {
        parent: (who: string) => `Parent of ${who}`,
        sibling: (who: string) => `Brother or sister of ${who}`,
        grandparent: (who: string) => `Grandparent of ${who}`,
        child: (who: string) => `Child of ${who}`,
        family: (who: string) => `Relative of ${who}`,
      },
    },
    suggestedRoles: [
      "Maid of honor",
      "Best man",
      "Bridesmaid",
      "Groomsman",
      "Officiant",
      "Ring bearer",
      "Flower girl",
      "Witness",
    ] as string[],
    submitAdd: "Add guest",
    errAdd: "Couldn't add. Try again.",
  },

  // Vendors
  vendors: {
    title: "Vendors",
    kicker: "12 vendors",
    sub: "2 booked · Union working 3 · 1 waiting on you",
    addVendor: "Add a vendor",
    filters: {
      all: "All",
      booked: "Booked",
      comparing: "In motion",
      todo: "To do",
    },
    unionQuiet: {
      before: "Union is quietly working on",
      strong: "3 of these",
      after: " right now. You'll only hear from it when a decision is yours.",
    },
    setNewSearch: "Set a new search in motion →",

    // Detail
    isNegotiating: (category: string) => `${category} · Union is negotiating`,
    openedOnYourBehalf: "Union opened on your behalf · Mon 9:12 AM",
    composerPlaceholder: "Ask Union to counter or adjust…",
    agreedLabel: "Agreed",
    agreedBody: {
      before: "Union held your budget and found",
      strong: "$540 in savings",
      after: ". Approve to lock it in and release the deposit.",
    },
    approveDeposit: "Approve & send deposit",

    // Search setup
    searchNewTitle: "New search",
    searchNewSubtitle: "Photographer",
    searchDemoNotice:
      "Sample data — this is a preview of how you'd brief Union on a new search. It isn't connected to your account yet.",
    findPhotographer: "Let's find your photographer.",
    searchNote: {
      lead: "I'll handle the searching, outreach and comparing.",
      strong: "I never book, pay, or commit to anything without your yes",
      trail: " — you'll approve every shortlist and quote.",
    },
    styleYouLove: "Style you love",
    budget: "Budget",
    budgetRange: "$4,000 – $5,000",
    flexible: "flexible",
    unionWillBeat: "Union will try to beat the top of this range.",
    mustHaves: "Must-haves",
    anythingElse: "Anything else?",
    anythingElseDefault:
      "Warm and candid — loves catching real moments over posing. Bonus if they know the Wildflower Barn.",
    startSearch: "Start the search",
    searchMyself: "I'd rather search myself",
    styles: [
      "Documentary",
      "Golden-hour",
      "Editorial",
      "Film / analog",
      "Light & airy",
      "Moody",
    ] as string[],
    stylesDefault: ["Documentary", "Golden-hour"] as string[],
    musts: [
      "Full-day coverage",
      "Second shooter",
      "Engagement shoot",
      "Fine-art prints",
    ] as string[],
    mustsDefault: ["Full-day coverage", "Second shooter"] as string[],

    // Search active
    searchActiveTitle: "Photographer search",
    searchActiveStarted: "Started 2 days ago",
    unionIsOnIt: "Union is on it",
    reachedOut: "reached out",
    replied: "replied",
    finalists: "finalists",
    oneQuickCall: "One quick call",
    searchAsk: {
      before: "The two I love most come in around",
      priceOver: "$5,400",
      middle:
        " — just over your range, but both include a second shooter ",
      italic: "and",
      end: " an album. Want me to stretch the budget, or hold firm at $5,000?",
    },
    stretchBudget: "Stretch to $5,400",
    holdBudget: "Hold at $5,000",
    activity: "Activity",
    browseMyself: "Browse all photographers myself →",

    // New vendor
    addTitle: "Add a vendor",
    addSubtitle: "New to Union",
    addHeadline: "Add a vendor we don't know yet.",
    addNote: {
      before: "Once you add them, they join the",
      strong: "Union directory",
      after:
        ". I can start a conversation on your behalf — and future couples can find them too.",
    },
    vendorName: "Vendor name",
    vendorNameDefault: "Fernwood Film Co.",
    category: "Category",
    categories: [
      "Photography",
      "Video",
      "Florals",
      "Music",
      "Other",
    ] as string[],
    whereBased: "Where they're based",
    whereBasedDefault: "Hudson Valley, NY",
    howToReach: "How to reach them",
    reachWebsiteDefault: "fernwoodfilm.co",
    reachContactPlaceholder: "Email or phone (optional)",
    whyYouLove: "Why you love them",
    whyYouLoveDefault:
      "Shot my sister's wedding on film — unreal with natural light. Not sure they're on any platform yet.",
    addToDirectory:
      "Add to the Union directory so other couples can discover them.",
    addAndReach: "Add & let Union reach out",
    previewOnly: "Preview only — nothing was saved to your account.",
  },

  // Plan
  // Union tab: hand something to Union (docs/product/organiser-ia.md)
  union: {
    kicker: "Hand something to Union",
    title: "What can Union take off your plate?",
    composerLabel: "Ask Union anything",
    composerPlaceholder: "Ask Union anything, or describe what you need…",
    send: "Send to Union",
    composerSample:
      "Sample: Union can't read free-form requests yet. Start one of the requests below.",
    startSection: "Start a request",
    photographerTitle: "Find a photographer",
    photographerSub: "Union shortlists, reaches out and negotiates for you",
    openSection: "Your requests",
    requestProgress: (reached: number, finalists: number) =>
      `${reached} reached out · ${finalists} finalists`,
    latitudeSection: "How much Union does on its own",
    latitudeShort: {
      ask: "Union checks with you before booking or paying",
      suggest: "Union suggests the next step and waits for your go-ahead",
      auto: "Union handles the routine calls itself",
    },
    forThisRequest: "for this request",
    latitudeDefault: (level: string) => `Your default: ${level}`,
    yourDefault: "your default",
    changeDefault: "Change the default",
    latitudeGroup: "How much Union does on its own, for this request",
    requestLatitude: (level: string, overridden: boolean) =>
      overridden ? `For this request: ${level} (not your default)` : `For this request: ${level} (your default)`,
  },

  plan: {
    title: "What's next",
    kicker: "68 days out",
    unionOrder:
      "These are ordered by what has the least breathing room. Hand any of them to me.",
    thisWeek: "This week",
    bookSoon: "Book soon · Union suggests",
    later: "Later — I'll remind you",
    ownerYou: "You",
    ownerUnion: "Union",

    // Budget
    budgetTitle: "Budget",
    budgetSubtitle: "Sample figures",
    committedOf: (total: string) => `Committed of ${total}`,
    underCeiling: {
      strong: (amount: string) => `${amount} under`,
      trail: " your ceiling — you have room to breathe.",
    },
    unionSavings: {
      before: "Union found",
      strong: "$1,180 in savings",
      after: " this month through negotiation.",
    },
    byLine: "Budget lines",
    lineNoVendor: "No vendor",
    lineAmounts: (committed: string, planned: string) => `${committed} of ${planned}`,
    lineQuote: (amount: string) => `Quote ${amount}`,
    lineStatus: { todo: "To do", in_motion: "In motion", booked: "Booked" },
    overCeiling: (amount: string) => `${amount} over your ceiling.`,

    // Weekend
    weekendTitle: "The weekend",
    weekendSubtitle: "Sept 19 – 21 · run-of-show",
    days: {
      fri: { code: "FRI", label: "Welcome" },
      sat: { code: "SAT", label: "The day" },
      sun: { code: "SUN", label: "Brunch" },
    },
    weekendNote:
      "Union sends each vendor only their slice of this — arrival time, location, contact — one week out.",

    // Team
    teamTitle: "Plan together",
    teamSubtitle: (n: number) => `Your team · ${n}`,
    inviteHelper: "Invite someone to help",
    inviteBody: "They'll see everything and can act with you.",
    invitePlaceholder: "Email address…",
    inviteSending: "Inviting…",
    inviteInvalid: "Enter a valid email address.",
    inviteDuplicate: "Already invited.",
    inviteError: "Couldn't send that invite — try again.",
    inviteSelf: "That's your own address — you're already on the team.",
    inviteSent: (email: string) => `Invitation emailed to ${email}.`,
    // The row saves even when the mail doesn't, so don't claim it was sent.
    inviteSavedNotSent:
      "Saved, but we couldn't email them. They'll join automatically the first time they sign in with that address.",
    // The one delivery failure the inviter can act on: wait, then invite again.
    inviteSavedRateLimited:
      "Saved, but we can't send more emails right now, so this one didn't go out. Invite them again in a few minutes, or they'll join automatically the first time they sign in with that address.",
    cancelInvite: "Cancel invite",
    removeCoOrganiser: "Remove",
    removeConfirm: (name: string) =>
      `Remove ${name} as a co-organiser? They will immediately lose access to this wedding.`,
    removeError: "Couldn't remove that co-organiser — try again.",
    activityEmpty: "Nothing yet — what you and Union do together will show up here.",
    activityGuestAdded: (name: string) => `added ${name} as a guest`,
    activityRsvpAttending: "RSVP'd yes",
    activityRsvpMaybe: "RSVP'd maybe",
    activityRsvpDeclined: "RSVP'd no",
    activityCollaboratorInvited: (email: string) =>
      `invited ${email} to plan together`,
    activityCollaboratorJoined: "joined to plan together",
    activityAutonomyChanged: (level: string) =>
      `set how much Union does on its own to “${level}”`,
    you: "You",
    roles: {
      owner: "Owner",
      coOrganiser: "Co-organiser",
      pending: "Pending",
    },
    ownerSub: "Owner · full access",
    activeSub: (when: string) => `Joined ${when} · full access`,
    pendingSub: (when: string) => `Invited ${when} · awaiting reply`,

    // How much Union does on its own: set from Account › Union since the
    // organiser navigation was restructured (docs/product/organiser-ia.md);
    // the labels also word the team's activity feed.
    autonomyLabel: "How much Union does on its own",
    autonomyAsk: "Ask first",
    autonomySuggest: "Suggest",
    autonomyAuto: "Auto",
    autonomyDescAsk:
      "Union brings you every option and waits for your yes before it books, pays, or replies on your behalf.",
    autonomyDescSuggest:
      "Union recommends the next step and gets your go-ahead before anything happens.",
    autonomyDescAuto:
      "Union handles the routine calls itself, and only interrupts you for the decisions that matter.",
    autonomyError: "Couldn't save that — try again.",
  },

  // Settings
  settings: {
    title: "Settings",
    language: "Language",
    languageHint: "Choose the language for the Union app.",
    account: "Account",
    signOut: "Sign out",
  },

  // Account hub — "You", "Your wedding", how Union works, privacy
  account: {
    kicker: "Account",
    title: "You",
    version: "Union for web · v1.0",

    weddingSection: "Your wedding",
    weddingRowFallback: "Add your date & venue",
    switchWedding: "Switch wedding",
    switchWeddingSub: (n: number) => `${n} weddings available`,
    teamRowTitle: "Who's planning",
    // Now that this counts real collaborators it can legitimately be 1.
    teamRowSub: (n: number) =>
      n <= 1 ? "Just you so far" : `${n} planning together`,

    plusKicker: "Union Plus",
    plusTitle: "Your planner, fully unlocked",
    plusBody:
      "Unlimited negotiations, all vendor searches, and priority when Union reaches out on your behalf.",
    plusRenews: "Renews Sept 1 · $18/mo",
    managePlan: "Manage plan",

    unionSection: "Union",
    unionTitle: "How Union works for you",
    unionRowSub: "What it does on its own, the accounts it uses, what it tells you",
    unionAutonomyIntro: "Your default for everything you hand to Union.",
    unionAccountsSection: "Accounts Union uses",

    accountSection: "Account",
    billing: "Payment & billing",
    notificationsRow: "Notifications",
    notificationsSub: "What Union tells you about, and when",
    privacyRow: "Privacy & your data",

    // Edit profile
    profileTitle: "Your profile",
    profileSubtitle: "The details that are only about you.",
    detailsSection: "Your details",
    nameLabel: "Your name",
    editOnWedding: "Edit",
    nameEditsOnWedding:
      "Your name is edited from Your wedding — that's what Union uses everywhere it introduces you.",
    email: "Email",
    emailNote:
      "You sign in with an emailed code, so there's no password here — contact support if this needs to change.",
    phone: "Phone",
    phoneCountry: "Country",
    phoneLocalPlaceholder: "6 12 34 56 78",
    phoneHint:
      "Used for reminders and so a vendor can reach you fast if something needs a real answer.",
    saved: "Saved.",

    // Your wedding
    weddingTitle: "Your wedding",
    weddingKicker: "Wedding settings",
    partnerNotSet: "…",
    emptyPrompt:
      "Fill in your names and venue and Union starts building the plan around them.",
    detailsHeading: "The details",
    venueLabel: "Venue",
    venueVisibilityHint: "Guests see the venue name only with the full address.",
    addressLineLabel: "Address (number & street)",
    addressLinePlaceholder: "123 Orchard Rd",
    addressPostalCodeLabel: "Zip / postal code",
    addressPostalCodePlaceholder: "97031",
    addressCityLabel: "City",
    addressCityPlaceholder: "Hood River",
    addressAreaLabel: "Area",
    addressAreaPlaceholder: "OR",
    addressAreaHint: "State, region, department, or anything else worth mentioning.",
    addressCountryLabel: "Country",
    addressCountryPlaceholder: "United States",
    addressVisibilityLabel: "What guests see",
    addressVisibilityHidden: "Nothing — venue location not shared yet",
    addressVisibilityArea: "Area & country only",
    addressVisibilityPartial: "City + zip / postal code",
    addressVisibilityFull: "Venue name + full address",
    addressVisibilityHint:
      "Area requires both area and country. Partial shows City (postal code). Full shows the venue name, street address, and City (postal code). Area is never included in partial or full addresses.",
    addressVisibilityAreaError: "Enter both an area and country before sharing this option.",
    addressVisibilityPartialError:
      "Enter both a city and zip / postal code before sharing this option.",
    addressVisibilityFullError:
      "Enter the venue name, street address, city, and zip / postal code before sharing the full address.",
    guestTargetLabel: "Guest count · target",
    guestSideHint: (visibility: string, language: string) =>
      `Guests see: ${visibility}. They read: ${language}.`,
    guestSideLink: "Change in Guests › Invitation",
    addressNeededForGuests:
      "Guests are set to see more of the address than this leaves. Fill it in, or share less in Guests › Invitation first.",
    defaultLocaleLabel: "Language your guests read",
    defaultLocaleHint:
      "The language your invitation, forms and reminders are written for. It's the fallback, not the rule: a guest whose browser is set to another language gets that one, and you can pin a language for any one guest from their page.",
    styleLabel: "Style & vibe",
    stylePlaceholder: "Garden · warm neutrals · relaxed",
    manageSection: "Manage",
    deleteWedding: "Delete wedding & data",
    deleting: "Deleting…",
    deleteConfirmTitle: "Delete this wedding?",
    deleteConfirmBody: (couple: string) =>
      `This permanently deletes ${couple}'s wedding — guests, RSVPs, seating, everything. This can't be undone.`,
    deleteConfirmPrompt: "Type the phrase below to confirm.",
    deletePhrase: (name: string) => `delete ${name}'s wedding`,
    deleteConfirmAction: "Delete permanently",
    deleteConfirmMismatch: "That phrase doesn't match yet.",

    // Accounts Union uses (sample)
    connectedCalendar: "Calendar",
    connectedCalendarStatus: "Apple · on",
    connectedEmail: "Email for vendors",
    connectedOn: "Connected",
    connectedContacts: "Contacts",
    connectedOff: "Not connected",

    // Notifications
    notifTitle: "Notifications",
    notifPreviewNotice:
      "Preview — there's no notification engine wired up yet, so toggling these doesn't send anything. The channels below are illustrative.",
    notifyWhen: "Notify me when",
    notifVendorReplies: "A vendor replies",
    notifVendorRepliesSub: "Quotes, questions, confirmations",
    notifGuestRsvps: "A guest RSVPs",
    notifGuestRsvpsSub: "Yes, no, and dietary notes",
    notifUnionActions: "Union takes an action",
    notifUnionActionsSub: "When it books or negotiates for you",
    notifCoOrganiser: "A co-organiser does something",
    notifCoOrganiserSub: "Anyone you've invited to help plan",
    rhythm: "Rhythm",
    notifWeeklyDigest: "Weekly digest",
    notifWeeklyDigestSub: "One calm summary, Sunday evening",
    notifQuietHours: "Quiet hours",
    notifQuietHoursSub: "Nothing between 9pm and 8am",
    channels: "Channels",
    channelPush: "Push",
    channelOn: "On",
    channelEmail: "Email",
    channelDigestOnly: "Digest only",

    // Privacy
    privacyTitle: "Privacy & your data",
    privacyIntro:
      "Union keeps only what it needs to plan your wedding with you — no ad tracking, nothing sold. Here's what's stored, and where.",
    privacyWhatWeKeep: "What we keep",
    privacyAccountTitle: "Your account",
    privacyAccountBody: "Name, email, and phone — used to sign you in and reach you.",
    privacyWeddingTitle: "Your wedding",
    privacyWeddingBody:
      "Date, venue, guest target, and style — the facts Union plans around.",
    privacyGuestsTitle: "Your guest list",
    privacyGuestsBody:
      "Names, contact info, RSVPs, and dietary notes — visible only to you and anyone you invite to help.",
    privacyDeleteTitle: "Delete everything",
    privacyDeleteBody:
      "Deleting your wedding permanently removes it and everything under it — guests, RSVPs, seating, all of it.",
  },

  // Help & feedback — the in-app home for UserJot, which used to live in a
  // floating bubble that sat on top of the tab bar and the bottom actions.
  feedback: {
    kicker: "Help & feedback",
    title: "Tell us what you think",
    navLabel: "Feedback",

    // Entry point on the account hub
    hubTitle: "Help & feedback",
    hubBody: "Ideas, bugs, and what's coming next — we read every word.",

    intro:
      "Union is built with the people planning on it. Tell us what's missing, what got in your way, or what would make next week easier — it goes straight to the team.",

    shareTitle: "Share an idea or a problem",
    shareSub: "Feature requests, bugs, anything that felt wrong",
    roadmapTitle: "See what we're building",
    roadmapSub: "The roadmap, and what's already in progress",
    updatesTitle: "What's new",
    updatesSub: "Everything we've shipped lately",
  },

  // Public RSVP flow
  rsvp: {
    invalidTitle: "Invitation not found",
    invalidBody:
      "This link is missing or no longer valid. Check with the couple for a fresh invite.",
    joinPrompt: (couple: string) => `${couple} would love to have you.`,
    dateAt: (date: string, venue: string) => `${date} · ${venue}`,
    accept: "Yes, I'll be there",
    decline: "Sadly, I can't make it",
    dietaryLabel: "Any dietary notes?",
    dietaryPlaceholder: "Vegetarian, gluten-free, allergies…",
    messageLabel: "A note for the couple (optional)",
    messagePlaceholder: "Can't wait to celebrate with you!",
    submit: "Send my reply",
    submitting: "Sending…",
    thanksAccept: (couple: string) =>
      `Thank you! ${couple} have been notified you're coming.`,
    thanksDecline: (couple: string) =>
      `Your reply has been sent. ${couple} will miss you.`,
    update: "Update my reply",
  },

  // The faire-part welcome a guest meets first, on a personal or group link.
  welcome: {
    titleNamed: "you have received an invitation",
    titleAnon: ["You have received", "an invitation"],
    // The card's default wording, one template per slot (see lib/fairePart.ts). The couple can
    // replace any of them from the faire-part editor.
    copy: {
      front_intro: "are delighted to invite you to celebrate their wedding",
      front_dates: "{{dates}}",
      front_place: "[In {{area}} ♡][In {{city}} ♡]",
      greeting: "{{guest_first_name}},",
      moments: "There are moments we especially want to share with the people who matter to us.",
      invite:
        "We would be so happy to see you[ in {{area}},][ in {{city}},][ {{dates_spoken}},] to celebrate our wedding and share {{duration}} of celebration, joy and beautiful memories.",
      hope: "We truly hope you will be able to join us. We can't wait to live these beautiful moments with you.",
      closing: "With all our love,",
      signature: "{{couple}}",
    },
    // How long the wedding lasts, as the {{duration}} field reads; null when no date is known.
    duration: (days: number | null) => {
      const words = ["", "a", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
      return days === null ? "moments" : days === 1 ? "a day" : `${words[days] || days} days`;
    },
    hint: "Tap the seal or scroll",
    open: "Open the envelope",
    flipCard: "Turn the card over",
    flipHint: "Tap the card to turn it over.",
    skip: "Skip",
    respond: "Respond to the invitation",
    continue: "See the rest",
    respondNow: "Reply right away",
    seeAgain: "See the invitation again",
  },

  // Group link (/join/[code]): the WhatsApp-group entry point, where a guest
  // finds their own invitation by name.
  join: {
    invalidTitle: "Link not found",
    invalidBody:
      "This invitation link is missing or no longer valid. Check with the couple for a fresh one.",
    heroKicker: "Wedding Invitation",
  },

  guestJoin: {
    title: "Find your invitation",
    nameSubtitle: "Enter your first name as the couple would write it.",
    firstNameLabel: "First name",
    lastNameTitle: "And your last name?",
    lastNameSubtitle: (firstName: string) =>
      `Several guests are called ${firstName}. Your last name tells us which invitation is yours.`,
    lastNameLabel: "Last name",
    continueButton: "Continue",
    searching: "Searching…",
    securityNote: "Union never shows the guest list.",
    emailTitle: "Confirm it's you",
    emailSubtitle:
      "Enter your email and we'll send you a code. You won't need it again on this device.",
    emailLabel: "Email",
    emailPlaceholder: "you@email.com",
    sendCodeButton: "Send me a code",
    sending: "Sending…",
    codeTitle: "Check your email",
    codeSent: (email: string) => `We sent a code to ${email}.`,
    codeLabel: "Code",
    codePlaceholder: "12345678",
    verifyButton: "Open my invitation",
    verifying: "Checking…",
    resendButton: "Resend code",
    changeEmail: "Use another email",
    someoneElse: "Someone else",
    notFoundTitle: "We couldn't find your invitation",
    notFoundBody: (couple: string) =>
      `Check the spelling, or try the name ${couple} would use for you. If it still doesn't work, contact them.`,
    ambiguousTitle: "We need the couple's help",
    ambiguousBody: (couple: string) =>
      `Several guests have exactly this name. Please contact ${couple} so they can send you your own link.`,
    alreadySecuredTitle: "This invitation is already in use",
    alreadySecuredBody: (couple: string) =>
      `It was opened with another email. If that wasn't you, contact ${couple}: they can reset it.`,
    emailMismatch: (couple: string) =>
      `${couple} have a different email for you. Use that one, or contact them.`,
    invalidEmail: "That doesn't look like an email address.",
    rateLimited: "Too many attempts. Please wait a few minutes and try again.",
    tryAgainButton: "Try again",
    invalidCode: "That code didn't work, or it's expired.",
    sendCodeError: "We couldn't send the code. Please try again.",
    genericError: "Something went wrong. Please try again.",
    redirecting: "Taking you to your invitation…",
  },

  // Asked when a guest replies, if the couple has no email for them.
  replyEmail: {
    label: "Your email",
    hintRequired: (couple: string) =>
      `So ${couple} can send you the practical details.`,
    hintOptional: (couple: string) =>
      `Optional. Lets ${couple} send you the practical details.`,
    placeholder: "you@email.com",
    required: "Please enter your email so the couple can reach you.",
    invalid: "That doesn't look like an email address.",
    suggestion: (email: string) => `Did you mean ${email}?`,
    saveError: "We couldn't save your email. Please try again.",
    // Asked once the guest has typed it: they can't change it afterwards.
    confirmTitle: "Is this email correct?",
    confirmBody: (couple: string) =>
      `${couple} will use it to send you the practical details, and you won't be able to change it yourself afterwards.`,
    confirmYes: "Yes, it's correct",
    confirmFix: "No, let me fix it",
    suggestionBody: (typed: string) => `You typed ${typed}.`,
    useSuggestion: (email: string) => `Use ${email}`,
    keepTyped: "Keep what I typed",
    // On the thank-you screen, once they've given it.
    thanksEmail: (email: string, couple: string) =>
      `${couple} will write to you at ${email}. Wrong address? Ask them to change it: only they can.`,
  },

  // A guest's email on their page in the organiser app.
  pickers: {
    groupSearch: "Search groups or type to create…",
    groupAddAnother: "Add another group…",
    groupRemove: (name: string) => `Remove ${name}`,
    groupCreate: (name: string) => `+ Create “${name}”`,
    groupAddError: "Couldn't add group.",
    groupRemoveError: "Couldn't remove group.",
    groupCreateError: "Couldn't create group.",
    typeName: "Type a name…",
    noMatch: "No match.",
    typeOrAdd: "Type a name — or add someone new.",
    typeOnly: "Type a name.",
    add: "Add",
    createNew: (verb: string, name: string) => `+ ${verb} "${name}" as a new guest`,
    firstName: "First name",
    lastName: "Last name",
    emailOptional: "Email (optional)",
    phoneOptional: "Phone (optional)",
    ageOptional: "Age (optional)",
    groups: "Groups",
    roleOptional: "Role (optional — bridesmaid, ring bearer…)",
    notesOptional: "Notes (optional)",
    remove: "Remove",
  },
  guestEmailStatus: {
    confirmed: "Confirmed",
    organiserUnconfirmed: "Not confirmed · added by you",
    guestUnconfirmed: "Not confirmed · given by the guest",
    none: "No email yet",
    secured: "This guest's invitation is secured: it opens from the group link only after an email code.",
    resetButton: "Reset access",
    resetConfirm: (name: string) =>
      `Reset ${name}'s access? Whoever secured this invitation through the group link loses it, and an email the guest gave is removed. An email you entered stays.`,
    resetDone:
      "Access reset. The next person to confirm an email from the group link secures this invitation.",
    resetLimit:
      "Their personal link is unchanged: anyone who already has it can still open the invitation.",
    resetError: "Couldn't reset access.",
  },

  guestNames: {
    duplicateFirstName: (name: string) =>
      `You already have a guest called ${name}. Give both a last name so each can find their own invitation from the group link.`,
  },

  // Organiser-facing "Group link" tool — the /guests/group-link page.
  groupLink: {
    title: "Group link",
    subtitle: "Share one link with a whole group",
    copyButton: "Copy link",
    copied: "Copied!",
    whatsappButton: "Share on WhatsApp",
    whatsappMessage: (couple: string, link: string) =>
      `Hello everyone! 👋\n\n${couple} would love for you to confirm your attendance:\n${link}`,
    howItWorksTitle: "How it works",
    howItWorksBody:
      "Share this link in a WhatsApp group, a group email or a family chat. Guests see the invitation, then find their own by typing their first name, and their last name only when several guests share it. Union never shows the guest list, and only guests already on your list can get in.",
    authModeTitle: "Guest verification",
    secureModeLabel: "Name + email code — recommended",
    secureModeHint:
      "After their name, guests confirm their email with a one-time code. If you entered an email for them, it has to be that one. Otherwise the first email confirmed secures the invitation, and you'll see it on the guest's page. Next time, that device goes straight in.",
    lightModeLabel: "Name only",
    lightModeHint:
      "Guests go straight in after typing their name, with no code. Simplest for guests, but anyone with the link who knows a guest's name can open and change their invitation. Guests without an email are asked for one when they reply.",
    personalLinksNote:
      "A guest's personal link (Copy link or SMS invite on their page) always opens their invitation directly, in both modes. Use it for guests who would struggle with the group link.",
  },

  offline: {
    title: "You're offline",
    body: "Union will reconnect the moment you're back online.",
  },
  configNotice: {
    title: "Union isn't configured yet",
    body:
      "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then reload.",
  },

  // Localized sample content: keys shared with sample.ts so /vendors, /plan,
  // /guests demo data reads in the current language.
  sample: {
    notice:
      "Sample data — a preview of this feature. It isn't connected to your account yet.",

    // Vendors board
    vendors: {
      wildflowerBarn: {
        name: "Wildflower Barn",
        category: "Venue",
        blurb: "Deposit paid, it's yours",
        statusLabel: "Booked",
      },
      emberOak: {
        name: "Ember & Oak",
        category: "Catering",
        blurb: "Union chasing signature",
        statusLabel: "Contract out",
      },
      wildStem: {
        name: "The Wild Stem",
        category: "Florals",
        blurb: "$540 under budget",
        statusLabel: "Approve",
      },
      larkLens: {
        name: "Lark & Lens",
        category: "Photography",
        blurb: "Union shortlisted 2",
        statusLabel: "Comparing",
      },
      astoria: {
        name: "Astoria Quartet",
        category: "Music",
        blurb: "Ceremony + cocktail hour",
        statusLabel: "Booked",
      },
      mille: {
        name: "Mille-Feuille",
        category: "Cake",
        blurb: "Not started yet",
        statusLabel: "To do",
      },
    },

    // Negotiation thread
    negotiation: {
      unionWho: "Union · for you",
      rosaWho: "Rosa · The Wild Stem",
      turn1:
        "Hi Rosa — Maya & Daniel adore your garden-style work. Their florals budget is $3,200. Your quote came in at $3,840. Is there any room to get closer?",
      turn2:
        "We could do $3,500 if we swap the imported peonies for local garden roses — honestly just as lush this time of year.",
      turn3:
        "Local roses sound perfect. Let's meet at $3,300 and we'll feature you on the couple's public vendor page. Deal?",
      turn4:
        "Deal — $3,300 it is. I'll send the updated contract over. 🌿",
    },

    // Today "Union is handling"
    handling: [
      {
        title: "Chasing Ember & Oak's signed contract",
        sub: "Catering · follow-up sent this morning",
        tag: "In motion",
      },
      {
        title: "Comparing 2 photographers",
        sub: "Both under budget · quotes back Thursday",
        tag: "In motion",
      },
      {
        title: "Confirming the Astoria Quartet",
        sub: "Arrival time & ceremony set list",
        tag: "In motion",
      },
    ] as { title: string; sub: string; tag: string }[],

    // Budget lines
    budgetLines: {
      venue: "Venue",
      catering: "Catering",
      florals: "Florals",
      photography: "Photography",
      music: "Music",
      attire: "Attire",
      cake: "Cake",
      rings: "Rings",
    },

    // Plan / What's next
    thisWeek: [
      {
        title: "Approve the florist's quote",
        sub: "$540 under budget. Locking it frees the deposit slot.",
        cta: "Review & approve",
      },
      {
        title: "Nudge 20 guests to RSVP",
        sub: "Cutoff for the caterer's headcount is in 3 weeks.",
        cta: "Let Union send reminders",
      },
    ] as { title: string; sub: string; cta: string }[],

    bookSoon: [
      { title: "Order invitations", sub: "6-week print + mail lead time" },
      {
        title: "Book a hair & makeup trial",
        sub: "Best trial dates fill 8 weeks out",
      },
      {
        title: "Reserve rentals — arch & chairs",
        sub: "Peak-season stock is limited",
      },
    ] as { title: string; sub: string }[],

    later: [
      "Finalize the menu tasting",
      "Confirm guest transport",
      "Write day-of timeline for vendors",
    ] as string[],

    // Weekend run-of-show
    schedule: [
      {
        time: "1:00",
        title: "Vendors arrive & set up",
        sub: "The Wild Stem · Ember & Oak",
        loc: "The barn — service entrance",
      },
      {
        time: "2:30",
        title: "Hair & makeup wraps",
        sub: "Bridal suite",
        loc: "Bridal suite, main house",
      },
      {
        time: "4:00",
        title: "Ceremony",
        sub: "Astoria Quartet plays",
        loc: "The lawn",
      },
      {
        time: "4:30",
        title: "Cocktail hour",
        sub: "Passed hors d'oeuvres",
        loc: "The orchard",
      },
      {
        time: "6:00",
        title: "Reception & dinner",
        sub: "Ember & Oak serves",
        loc: "The barn",
      },
      {
        time: "11:00",
        title: "Sparkler send-off",
        sub: "Shuttle #1 departs for the inn",
        loc: "Front drive",
      },
    ] as { time: string; title: string; sub: string; loc: string }[],

    // Photographer search
    search: {
      title: "Photographer search",
      started: "Started 2 days ago",
      timeline: [
        {
          text: "Shortlisted 6 who match your style",
          sub: "Filtered on documentary + golden-hour · Mon",
          done: true,
        },
        {
          text: "Reached out with your date & budget",
          sub: "Personalized note to each · Mon",
          done: true,
        },
        {
          text: "Lark & Lens replied — available!",
          sub: "Sent samples from a barn wedding · Tue",
          done: true,
        },
        {
          text: "Comparing 2 finalists for you",
          sub: "Waiting on your budget call above",
          done: false,
        },
      ] as { text: string; sub: string; done: boolean }[],
    },
  },

  // Faire-part editor (organiser): the wording of the invitation card
  fairePartEditor: {
    title: "Invitation card",
    subtitle: "The text of the card your guests open first, in each language. Anything you leave alone keeps the default wording.",
    front: "Front of the card",
    back: "Back of the card",
    slots: {
      front_intro: "Under your names",
      front_dates: "Dates",
      front_place: "Place",
      greeting: "Greeting",
      moments: "Opening",
      invite: "Invitation",
      hope: "Hope",
      closing: "Sign-off",
      signature: "Signature",
    },
    languageLabel: "Language you are writing",
    translateTo: (language: string) => `Translate into ${language}`,
    translating: "Translating…",
    translateNothing: (language: string) => `Nothing to translate: every line you changed already has your own ${language} wording.`,
    translateNoSource: (language: string) => `Change a line in ${language} first: lines left on their default wording already exist in both languages.`,
    translateDone: (count: number, language: string) =>
      `Filled ${count} ${language} line${count === 1 ? "" : "s"}. They are marked "Auto": read them, then save.`,
    auto: "Auto",
    reset: "Back to the default",
    defaultWording: "Default wording",
    unknownField: (names: string) => `Not a field: ${names}`,
    fieldsTitle: "Fields",
    fieldsHint: "Click a field to put it in the line you are writing. Each guest sees their own values.",
    fieldsSyntax:
      "{{city|area}} takes the first one that has a value. [ in {{area}}] is an optional part: it disappears if a field inside is empty. A line with an empty field outside brackets disappears whole.",
    fields: {
      guest_first_name: "The guest's first name (personal links only)",
      partner_one: "First partner",
      partner_two: "Second partner",
      couple: "Both names",
      dates: "Dates, short",
      dates_spoken: "Dates, in a sentence",
      duration: "How long it lasts",
      venue: "Venue name",
      area: "Area",
      city: "City",
      country: "Country",
    },
    previewTitle: "Preview",
    previewFront: "Front",
    previewBack: "Back",
    previewAs: "Previewed as",
    previewPersonal: "A guest with a personal link",
    previewGroup: "A guest on the group link",
    previewName: "Guest's first name",
    previewNote: "With your wedding's real names, date and place, as far as your address visibility lets guests see them.",
    save: "Save",
    saving: "Saving…",
    saved: "Saved",
    savedTranslated: (count: number) =>
      `Saved. ${count} line${count === 1 ? "" : "s"} translated automatically into the other language and marked "Auto": guests see them as they are, so read them when you can.`,
    savedTranslationFailed: (reason: string) =>
      `Saved, but the automatic translation did not work (${reason}). In the other language, guests will see the default wording until you write it or translate it.`,
    saveError: "Couldn't save.",
    translationSkipped: (count: number) =>
      `${count} translation${count === 1 ? " was" : "s were"} not used because it changed a {{field}} or a bracket: ${count === 1 ? "that line keeps" : "those lines keep"} the default wording in the other language.`,
    tooLong: (side: "front" | "back") =>
      `The ${side} of the card is too long: the text is already as small as it can go. Shorten a line, or part of it will spill over the edge of the card.`,
    translateError: "Couldn't translate the card.",
    signedOut: "You're signed out.",
  },

  // SMS invitation template (settings page)
  smsTemplate: {
    title: "SMS template",
    subtitle:
      "Draft the invitation SMS once — Union will personalise every send with the guest's first name and their access link.",
    apiKeyLabel: "Your Brevo account",
    apiKeyField: "Brevo API key",
    apiKeyPlaceholder: "xkeysib-…",
    apiKeyShow: "Show",
    apiKeyHide: "Hide",
    apiKeyHint: "SMS sends run on your own Brevo account, not Union's — grab your transactional API key from",
    apiKeyLinkText: "Brevo → Settings → API Keys",
    apiKeyCreditsHint:
      "Note: Brevo also requires you to purchase an SMS credits add-on before sending works — email credits alone aren't enough.",
    senderLabel: "Sender",
    senderField: "SMS sender name or phone",
    senderPlaceholder: "e.g. Maya, or +33612345678",
    senderHint:
      "Up to 11 letters/digits for a name, or a phone number in international format. Guests see this as the sender of your SMS.",
    templateLabel: "Message",
    templateHint:
      "Use the tokens below to insert dynamic fields. Everything else is written as-is.",
    placeholderTitle: (key: string) => `Insert ${key}`,
    previewLabel: "Live preview",
    previewHint:
      "How the message renders for a sample guest — updates as you type.",
    previewEmpty: "Type a message above to see the preview.",
    charCount: (n: number) => `${n} character${n === 1 ? "" : "s"}`,
    segmentCount: (n: number, enc: string) =>
      `${n} SMS · ${enc}`,
    save: "Save template",
    saved: "Saved",
  },
  // The signed-in guest hub (/guest/[token]) — the stationery-styled page a
  // guest lands on after the welcome and identity steps.
  // The wedding page: the parts a guest reads after the faire-part.
  carton: {
    chips: { invitation: "The invitation", weekend: "The weekend", day: "The day", venue: "The venue", dress: "What to wear", questions: "Questions", reply: "Reply" },
    sections: "Sections",
    dateSoon: "Date to come",
    cardAria: "Wedding invitation",
    cardStarts: (day: string) => `The celebrations start on ${day}`,
    invite: ["Are delighted to invite you", "to their wedding"],
    venueSoon: "The venue, soon revealed",
    weekendTitle: "How the weekend unfolds",
    dayTitle: "How the day unfolds",
    programmeDetails: "The programme in detail",
    allDay: "All day",
    time: (hhmm: string): string => {
      const [h, m] = hhmm.split(":").map(Number);
      return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
    },
    wordTitle: "A word from us",
    venueTitle: "The venue",
    howToCome: "How to join us?",
    waysIntro: "A few ways to get here",
    shuttleNote: "Shown because you're coming.",
    addressSoon: "The exact address comes closer to the date.",
    stays: "Where to stay",
    dressTitle: "The dress code",
    dressAlt: "Guests in elegant clothes, in natural tones",
    paletteAria: "The wedding palette",
    moreIdeas: "A few more ideas",
    faqKicker: "FAQ",
    faqTitle: "Your questions",
    replyTitle: "Your reply",
    replyReceived: "Got it",
    pleaseReply: "Please let us know",
    by: (date: string) => `by ${date}`,
    soonTitle: "Replies open soon",
    opensOn: (date: string) => `from ${date}`,
    closedTitle: "Replies are closed",
    closedHelp: (couple: string) => `Something changed? Let ${couple} know directly.`,
    coming: "Will you join us?",
    notSure: "Or, for now:",
    thanks: (name: string) => `Thank you, ${name}!`,
    thanksYes: "We can't wait to see you.",
    thanksMaybe: "Noted. Tell us as soon as you know.",
    missYou: "We'll miss you",
    thanksNo: "Thank you for letting us know.",
    editReply: "Change my reply",
    addToCalendar: "Add to my calendar",
    eventTitle: (couple: string) => (couple ? `${couple}: the wedding` : "The wedding"),
    otherForms: "Still to fill in",
    formFill: "Fill in",
    formDone: "Sent",
    formSoon: "Soon",
    formClosed: "Closed",
    countdownAria: "Countdown",
    only: "Only",
    units: { days: "days", hours: "hours", minutes: "minutes", seconds: "seconds" },
    beforeGlasses: "before we raise our glasses",
    dockReply: "Reply to the invitation",
    dockYes: (people: number): string => (people > 1 ? `You're coming, ${people} of you` : "You're coming"),
    dockMaybe: "Maybe, to confirm",
    dockNo: "You're not coming",
    edit: "Change",
    confirm: "Confirm",
    contact: "Contact",
  },
  medallion: {
    saveTheDate: ["Save", "the", "date"],
    invite: ["Are delighted to invite you", "to their wedding"],
    chips: { invitation: "The invitation", weekend: "The weekend", venue: "The venue", dress: "What to wear", reply: "Reply" },
    sections: "Sections",
    weekendTitle: "The weekend",
    weekendLead: (days: number): string => (days > 1 ? `${days} days, for all of them or a part` : "One day, together"),
    weekendAria: "How the weekend unfolds",
    allDay: "All day",
    time: (hhmm: string): string => {
      const [h, m] = hhmm.split(":").map(Number);
      const hour = ((h + 11) % 12) + 1;
      return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
    },
    venueAria: "The venue",
    venueLead: "Getting here, staying, sharing the ride",
    howToCome: "How to get here?",
    waysIntro: "A few ways to reach us, pick yours.",
    stays: "Where to stay",
    addressSoon: "The exact address comes closer to the date.",
    dressCode: "Dress code",
    paletteAria: "The wedding palette",
    moreIdeas: "A few more ideas",
    rsvp: "RSVP",
    pleaseReply: "Please reply",
    asap: "as soon as you can",
    by: (date: string) => `by ${date}`,
    opensOn: (date: string) => `from ${date}`,
    soonTitle: "Replies open soon",
    editNote: "You can change your reply while replies are open.",
    closedTitle: "Replies are closed",
    contactUs: "Get in touch",
    thanks: (name: string) => `Thank you, ${name}!`,
    missYou: "We'll miss you",
    thanksYes: "We can't wait to see you.",
    thanksMaybe: "We've noted a maybe.",
    thanksNo: "Thank you for letting us know.",
    confirmNow: "Confirm now",
    changeAnytime: "You can change your mind while replies are open.",
    countdownAria: "Countdown",
    only: "Only",
    units: { days: "days", hours: "hours", minutes: "minutes", seconds: "seconds" },
    beforeGlasses: "before we raise our glasses",
    dockReply: "Reply to the invitation",
    dockYes: (people: number) => (people > 1 ? `You're coming, ${people} of you` : "You're coming"),
    dockMaybe: "Maybe · to confirm as soon as you can",
    dockNo: "You're not coming",
    dockClosed: "Replies closed",
    edit: "Change",
    confirm: "Confirm",
    changeMind: "Change my mind",
    contact: "Contact",
    stampAlt: "A lavender stamp",
    stampReceived: "Received",
    venuePictureAlt: "The venue",
    invitationCardAria: "Wedding invitation",
    otherForms: "Still to fill in",
  },
  weddingPage: {
    nav: {
      word: "Our word",
      weekend: "The programme",
      venue: "The venue",
      travel: "Carpool",
      dress: "What to wear",
      faq: "Questions",
      reply: "Your reply",
    },
    wordTitle: "Our word",
    countdown: (days: number): string =>
      days === 0 ? "It's today" : days === 1 ? "day before we raise our glasses" : "days before we raise our glasses",
    weekendTitle: "The programme",
    weekendLead: "Day by day.",
    addToCalendar: "Add to my calendar",
    calendarTitle: "In my calendar",
    calendarLead: "Pick the moments to add.",
    calendarIcs: "Apple Calendar or Outlook",
    calendarGoogle: "Google Calendar",
    calendarGoogleOne: "Google Calendar adds one moment at a time: keep just one ticked.",
    calendarNone: "Tick at least one moment.",
    close: "Close",
    venueTitle: "The venue",
    venueLead: "Getting there, and where to stay.",
    addressSoon: "The full address will be shared closer to the date.",
    appleMaps: "Apple Maps",
    googleMaps: "Google Maps",
    gettingThere: "Getting there",
    byTrain: "By train",
    byPlane: "By plane",
    byCar: "By car",
    shuttle: "The shuttle",
    shuttleNote: "Shown because you're coming.",
    stays: "Where to stay",
    dressTitle: "What to wear",
    palette: "The palette",
    faqTitle: "Questions",
    faqLead: "What we're often asked.",
    replyTitle: "Your reply",
    replyReceived: "Got it",
    replyBy: (date: string) => `Please reply by ${date}`,
    replyPlease: "Please let us know",
    repliesClosed: (date: string) => `Replies closed on ${date}`,
    repliesOpen: (date: string) => `Replies open on ${date}`,
    closedHelp: (couple: string) => `Something changed? Let ${couple} know directly.`,
    received: "Received",
    thanks: "Thank you!",
    thanksBody: "We can't wait to see you.",
    thanksMaybe: "Let us know as soon as you can.",
    thanksDeclined: "We'll miss you. You can still change your mind.",
    editUntil: (date: string) => `You can change your reply until ${date}.`,
    editReply: "Change my reply",
    otherForms: "Your other forms",
    dockReplyBy: (date: string) => `Reply · by ${date}`,
    dockReply: "Reply",
    dockEdit: "Change",
    dockClosed: "Replies closed",
    dockClosedOn: (date: string) => `Replies closed on ${date}`,
    dockMaybe: (date: string | null) => (date ? `Maybe · confirm by ${date}` : "Maybe · to confirm"),
    dockConfirm: "Confirm",
    dockChangeMind: "Change my mind",
    addWeekend: "Add the programme to my calendar",
    findCarpool: "Find a carpool",
  },

  guestHub: {
    demo: "Demo mode — your replies are simulated.",
    greeting: (name: string) => `Dear ${name},`,
    inviteLine: "invite you to celebrate their wedding",
    countdown: (days: number) => (days === 1 ? "Tomorrow" : `In ${days} days`),
    coming: "You'll be with us",
    notComing: "You won't be able to make it",
    maybe: "You're not sure yet",
    discover: "Discover",
    menu: "Menu",
    sections: "Sections",
    statusPending: "To do",
    statusDone: "Done",
    statusSoon: "Coming soon",
    statusClosed: "Closed",
    reply: "Reply",
    edit: "Edit",
    confirm: "Confirm",
    finalCheck: "Final check-in",
    questions: (n: number) => `${n} question${n === 1 ? "" : "s"}`,
    answeredFor: (n: number, total: number) => `Answered for ${n} of ${total}`,
    footer: "See you soon",
  },

  // The question-by-question form chrome shared by every guest form.
  guestFlow: {
    ok: "OK",
    start: "Start",
    send: "Send",
    pressEnter: "press Enter ↵",
    shiftEnter: "Shift ⇧ + Enter ↵ for a new line",
    required: "Please answer this question.",
    error: "Something went wrong. Please try again.",
    close: "Close",
    previous: "Previous question",
    next: "Next question",
    typeHere: "Type your answer here…",
    chooseMany: "Choose as many as you like",
    optional: "Optional",
    forYou: "For you",
    forPerson: (name: string) => `For ${name}`,
    duration: (minutes: number) => `Takes ${minutes} min`,
    back: "Back to the invitation",
    progress: (step: number, total: number) => `Question ${step} of ${total}`,
  },

  // The RSVP, asked one question at a time.
  rsvpFlow: {
    changeAnswer: (label: string) => `Change my answer: ${label}`,
    attend: (name: string) => `${name}, will you join us?`,
    companion: (name: string) => `Will ${name} join us?`,
    addSomeone: "Is anyone else coming with you?",
    addPartner: "My partner",
    addChild: "A child",
    addNobody: "No, that's everyone",
    partnerName: "What's your partner's name?",
    childName: "What's the child's name?",
    firstName: "First name",
    lastName: "Last name (optional)",
    firstNameRequired: "First name is required.",
    lookalike: "This name looks like someone already on the list:",
    addedBy: (name: string) => `added by ${name}`,
    addAnyway: "No, add as new",
    cancel: "Cancel",
    thanksComing: (name: string) => `See you soon, ${name}!`,
    thanksNotComing: (name: string) => `Thank you, ${name}`,
    comingBody: (couple: string) => `${couple} have your reply. We can't wait to celebrate with you.`,
    notComingBody: (couple: string) => `${couple} have your reply. You'll be missed.`,
    thanksMaybe: (name: string) => `Thank you, ${name}`,
    maybeBody: (couple: string) => `${couple} have your reply. Change it here as soon as you know.`,
    firmAnswerNeeded: "The couple now need a firm answer. Please pick one.",
  },

  // A couple's own form, asked one question at a time.
  formFlow: {
    thanks: "Thank you!",
    thanksBody: "Your answers have been sent to the couple.",
  },

  // "Share my travel" on the travel board, asked one question at a time.
  travelFlow: {
    open: "Share my travel",
    intro: "Share your travel",
    introBody: "Other guests coming your way can get in touch and travel with you.",
    from: "Where are you leaving from?",
    fromPlaceholder: "e.g. Lyon, Paris Gare de Lyon…",
    method: "How are you travelling?",
    driving: "With my own car",
    rental: "In a rental car",
    lookingForRide: "I'm looking for a ride",
    seats: "How many seats do you have free?",
    notes: "Anything to add?",
    notesPlaceholder: "e.g. Leaving Friday afternoon, happy to stop along the way.",
    publish: "Publish",
    thanks: "Your trip is on the board",
    thanksBody: "Guests travelling the same way can now ask you for your details.",
  },

  // System defaults for the RSVP block's guest-facing wording — what a guest
  // reads when the couple hasn't written their own. Lives here rather than in
  // a component so the form builder's placeholders and preview show exactly
  // what the guest portal will render, in whichever language the guest reads.
  formDefaults: {
    rsvp: {
      primary: {
        title: "Attendance RSVP",
        subtitle: "Let us know if you and your companions will join us.",
        labelAttending: "Attending",
        labelMaybe: "Not sure yet",
        labelDeclined: "Declined",
      },
      reconfirmation: {
        title: "Still coming?",
        subtitle:
          "A quick check-in before the big day — confirm or update your RSVP.",
      },
    },
  },
};

// Widening `typeof en` to a Dictionary type keeps every key + function
// signature in the shape, but relaxes the value type from a specific string
// literal (like "Sign in") down to `string`. Otherwise the FR file would
// have to write the exact same English literals — the whole point of the
// typed-dictionaries setup is to enforce shape parity, not literal parity.
export type Dictionary = typeof en;
