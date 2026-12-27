/** Possible duplicates (/guests/duplicates) and the panel that merges guests. */
export const duplicates = {
  title: "Possible duplicates",
  subtitle: "Guests with the same name — usually a child two co-parents both added",
  nothing: "Nothing to review.",
  nothingBody: "No matching names in your guest list.",
  loadFailed: "Couldn't load.",
  hideFailed: "Couldn't hide.",
  restoreFailed: "Couldn't restore.",

  manual: "Merge two guests manually",
  manualBody:
    "Pick two guests to compare side by side. Use this for cases the auto-detector missed — different spellings, nicknames, etc. The review step shows every field so you can verify before merging.",
  gone: "Couldn't find those guests anymore. Reload the page.",
  first: "First guest",
  second: "Second guest",
  compare: "Compare",
  change: "Change",
  typeName: "Type a name…",

  hidden: (n: number) => `${n} hidden suggestion${n === 1 ? "" : "s"}`,
  matches: (n: number) => `${n} matches`,
  age: (years: number) => `${years}y`,
  noContact: "no contact info",
  reply: { attending: "RSVP: attending", maybe: "RSVP: maybe", declined: "RSVP: declined" } as Record<string, string>,
  addedBy: (name: string) => `added by ${name}`,
  restore: "Restore suggestion",
  review: "Review merge",
  different: "These are different people — hide",

  merge: {
    fields: {
      first_name: "First name",
      last_name: "Last name",
      email: "Email",
      phone: "Phone",
      age_years: "Age",
      guest_group: "Group (primary)",
      role: "Role",
      notes: "Notes",
    },
    allMatch: (n: number) => `Every field matches across ${n} guests. The merge is safe.`,
    summary: {
      matching: (n: number) => `${n} matching field${n === 1 ? "" : "s"}, `,
      after: " to resolve. Every field is shown below so you can double-check before confirming.",
    },
    different: (n: number) => `${n} different values`,
    agreed: "all match",
    set: (n: number, total: number) => `${n}/${total} set`,
    blank: "all blank",
    blankEverywhere: "Blank on every guest.",
    blankOnOther: (n: number) => `(blank on ${n} other)`,
    from: (names: string) => `from ${names}`,
    leaveBlank: "Leave blank",
    blankOn: (n: number) => `(blank on ${n})`,
    custom: "Custom value",
    enterCustom: "+ Enter a different value",
    failed: "Merge failed.",
    merging: "Merging…",
    submit: "Merge",
  },
};

export type DuplicatesDictionary = typeof duplicates;
