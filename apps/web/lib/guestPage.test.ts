import { describe, expect, it } from "vitest";
import {
  stayWords,
  EMPTY_GUEST_PAGE,
  groupMomentsByDay,
  guestPageTemplate,
  guestPaper,
  paragraphs,
  parseGuestPage,
  partHasContent,
  suggestedChildrenAnswer,
  suggestedContactAnswer,
  type DayPart,
} from "@union/shared";

describe("groupMomentsByDay", () => {
  const m = (id: string, day: string, starts_at: string | null) => ({ id, day, starts_at });

  it("orders days, then moments with no hour first, then by time", () => {
    const days = groupMomentsByDay([
      m("brunch", "2027-06-13", "11:00"),
      m("dinner", "2027-06-12", "20:00"),
      m("ceremony", "2027-06-12", "16:30"),
      m("all-day", "2027-06-12", null),
      m("welcome", "2027-06-11", "19:30"),
    ]);
    expect(days.map((d) => d.date)).toEqual(["2027-06-11", "2027-06-12", "2027-06-13"]);
    expect(days[1].moments.map((x) => x.id)).toEqual(["all-day", "ceremony", "dinner"]);
  });

  it("places a part of the day at its start, among the exact hours", () => {
    const part = (id: string, day_part: DayPart) => ({ ...m(id, "2027-06-12", null), day_part });
    const [day] = groupMomentsByDay([
      part("party", "evening"),
      m("dinner", "2027-06-12", "20:00"),
      m("ceremony", "2027-06-12", "16:30"),
      part("arrival", "afternoon"),
      m("hairdresser", "2027-06-12", "10:00"),
      part("breakfast", "morning"),
      m("no-time", "2027-06-12", null),
    ]);
    expect(day.moments.map((x) => x.id)).toEqual(["no-time", "breakfast", "hairdresser", "arrival", "ceremony", "party", "dinner"]);
  });

  it("places two parts in a row where the first one starts", () => {
    const [day] = groupMomentsByDay([
      m("petanque", "2027-06-13", "13:00"),
      { ...m("pool", "2027-06-13", null), day_part: "afternoon_evening" as const },
      m("coffee", "2027-06-13", "10:00"),
      { ...m("brunch", "2027-06-13", null), day_part: "morning_afternoon" as const },
    ]);
    expect(day.moments.map((x) => x.id)).toEqual(["brunch", "coffee", "pool", "petanque"]);
  });

  it("orders days across a month and a year end", () => {
    const days = groupMomentsByDay([m("b", "2028-01-01", null), m("a", "2027-12-31", null)]);
    expect(days.map((d) => d.date)).toEqual(["2027-12-31", "2028-01-01"]);
  });

  it("returns nothing for no moments", () => {
    expect(groupMomentsByDay([])).toEqual([]);
  });
});

describe("parseGuestPage", () => {
  it("reads a part of the day, and drops one it does not know", () => {
    const moment = { day: "2027-06-12", starts_at: null, title: { fr: "Dîner" } };
    const page = parseGuestPage({
      page: null,
      moments: [
        { ...moment, id: "a", day_part: "evening" },
        { ...moment, id: "b", day_part: "teatime" },
        { ...moment, id: "c" },
      ],
      faq: [],
      stays: [],
    });
    expect(page.moments.map((x) => x.day_part)).toEqual(["evening", null, null]);
  });

  it("reads what get_guest_page returns", () => {
    const page = parseGuestPage({
      page: {
        welcome: { fr: "Il y a huit ans…" },
        travel_train: null,
        travel_plane: null,
        travel_car: null,
        shuttle: null,
        dress_code: { fr: "Chic champêtre" },
        dress_text: null,
        dress_note: null,
        palette: [{ color: "#A4AE8F", name: { fr: "Sauge" } }],
      },
      moments: [{ id: "a", day: "2027-06-12", starts_at: "16:30", title: { fr: "Cérémonie" }, place: null, note: null }],
      faq: [{ id: "q", question: { fr: "Enfants ?" }, answer: { fr: "Oui" } }],
      stays: [{ id: "s", name: "Hôtel", price_note: "" }],
    });
    expect(page.page?.dress_code).toEqual({ fr: "Chic champêtre" });
    expect(page.page?.palette).toEqual([{ color: "#A4AE8F", name: { fr: "Sauge" } }]);
    expect(page.moments[0].starts_at).toBe("16:30");
    expect(page.moments[0].day).toBe("2027-06-12");
    expect(page.faq).toHaveLength(1);
    // A blank price line is no price line.
    expect(page.stays).toEqual([{ id: "s", name: "Hôtel", price_note: null }]);
  });

  it("never throws on missing or malformed data", () => {
    expect(parseGuestPage(null)).toEqual(EMPTY_GUEST_PAGE);
    expect(parseGuestPage("oops")).toEqual(EMPTY_GUEST_PAGE);
    const page = parseGuestPage({
      page: { palette: [{ color: "olive" }, "x", { color: "#000000" }] },
      // No id, no day, an old day_offset, a malformed day: all dropped.
      moments: [{ id: 3 }, { id: "x", day_offset: 1 }, { id: "y", day: "12/06/2027" }, { id: "ok", day: "2027-06-12" }],
      faq: "nope",
      stays: [{ name: "No id" }],
    });
    expect(page.page?.palette).toEqual([{ color: "#000000" }]);
    expect(page.moments.map((x) => x.id)).toEqual(["ok"]);
    expect(page.faq).toEqual([]);
    expect(page.stays).toEqual([]);
  });
});

describe("paragraphs", () => {
  it("splits the couple's word on blank lines", () => {
    expect(paragraphs("Un.\n\nDeux,\nsuite.\n \n\nTrois.")).toEqual(["Un.", "Deux,\nsuite.", "Trois."]);
    expect(paragraphs(undefined)).toEqual([]);
  });
});

describe("suggested answers", () => {
  it("answers the children question from the guest permissions", () => {
    expect(suggestedChildrenAnswer({ allow_guests_add_children: false, max_children_per_guest: null }).fr).toBe(
      "Les enfants attendus sont ceux nommés sur ton invitation.",
    );
    expect(suggestedChildrenAnswer({ allow_guests_add_children: true, max_children_per_guest: 2 }).en).toBe(
      "Yes, gladly. You can add up to 2 children when you reply.",
    );
    expect(suggestedChildrenAnswer({ allow_guests_add_children: true, max_children_per_guest: 1 }).fr).toBe(
      "Oui, avec joie. Tu peux ajouter jusqu’à 1 enfant en répondant.",
    );
    expect(suggestedChildrenAnswer({ allow_guests_add_children: true, max_children_per_guest: null }).en).toBe(
      "Yes, gladly. You can add them when you reply.",
    );
  });

  it("answers the contact question from a profile, or not at all", () => {
    expect(suggestedContactAnswer({ full_name: "Léa Martin", phone: "06 12 34 56 78" })).toEqual({
      fr: "Léa Martin · 06 12 34 56 78",
      en: "Léa Martin · 06 12 34 56 78",
    });
    expect(suggestedContactAnswer({ full_name: " ", phone: null })).toBeNull();
  });
});

describe("whether a page part has something to show", () => {
  const empty = { page: null, moments: [], faq: [], stays: [] };

  it("counts looks as what to wear only where they are drawn: the medallion look", () => {
    const looks = { ...empty, page: { dress_looks: [{ title: "For her" }] } };
    expect(partHasContent("dress", looks)).toBe(false);
    expect(partHasContent("dress", { ...looks, page: { ...looks.page, template: "medallion" } })).toBe(true);
  });

  it("counts nothing in an empty page, except carpooling", () => {
    expect(partHasContent("word", empty)).toBe(false);
    expect(partHasContent("weekend", empty)).toBe(false);
    expect(partHasContent("venue", empty)).toBe(false);
    expect(partHasContent("dress", empty)).toBe(false);
    expect(partHasContent("faq", empty)).toBe(false);
    expect(partHasContent("travel", empty)).toBe(true);
  });

  it("reads text in any language, and ignores blank text", () => {
    expect(partHasContent("word", { ...empty, page: { welcome: { en: "Hello" } } })).toBe(true);
    expect(partHasContent("word", { ...empty, page: { welcome: { fr: "  " } } })).toBe(false);
  });

  it("shows the venue from the settings alone, or from a way to come, or a stay", () => {
    expect(partHasContent("venue", { ...empty, venueName: "Domaine des Oliviers" })).toBe(true);
    expect(partHasContent("venue", { ...empty, page: { travel_train: "Gare d'Aix TGV" } })).toBe(true);
    expect(partHasContent("venue", { ...empty, stays: [{}] })).toBe(true);
  });

  it("gives a place's words in the guest's language, else its name and price line", () => {
    const [stay] = parseGuestPage({
      stays: [{ id: "s", name: "Au domaine", price_note: "90 €", guest_name: { en: "At the estate" }, guest_text: { fr: "Sur place" } }],
    }).stays;
    expect(stayWords(stay, "en")).toEqual({ name: "At the estate", text: "90 €" });
    expect(stayWords(stay, "fr")).toEqual({ name: "Au domaine", text: "Sur place" });
    expect(stayWords({ id: "t", name: "Hôtel", price_note: null }, "fr")).toEqual({ name: "Hôtel", text: "" });
  });

  it("keeps nine colours of a palette, and no more", () => {
    const palette = Array.from({ length: 11 }, (_, i) => ({ color: `#00000${i % 10}` }));
    expect(parseGuestPage({ page: { palette } }).page?.palette).toHaveLength(9);
  });

  it("shows the dress code from a palette alone", () => {
    expect(partHasContent("dress", { ...empty, page: { palette: [{ color: "#A4AE8F" }] } })).toBe(true);
  });

  it("shows the weekend and the questions once they hold one item", () => {
    expect(partHasContent("weekend", { ...empty, moments: [{}] })).toBe(true);
    expect(partHasContent("faq", { ...empty, faq: [{}] })).toBe(true);
  });

  it("reads the medallion design's content, and keeps it tidy", () => {
    const wedding = "20000000-0000-0000-0000-000000000080";
    const page = parseGuestPage({
      page: {
        template: "medallion",
        venue_intro: { fr: "Trois jours au milieu des oliviers" },
        venue_facts: [
          { title: { fr: "Sur place" }, text: { fr: "Une orangeraie" } },
          { title: { fr: "   " }, text: { fr: "Sans titre : écarté" } },
          { title: { fr: "Deux" } },
          { title: { fr: "Trois" } },
          { title: { fr: "Quatre : de trop" } },
        ],
        dress_looks: "nope",
        dress_more: { fr: "Une petite laine" },
        cover_photo: `${wedding}/50000000-0000-0000-0000-000000000001.jpg`,
        venue_photo: "../etc/passwd",
      },
      moments: [{ id: "a", day: "2027-06-12", title: { fr: "Cérémonie" }, icon: "rings" }, { id: "b", day: "2027-06-12", icon: "fireworks" }],
    });
    expect(page.page?.template).toBe("medallion");
    expect(page.page?.venue_facts?.map((f) => f.title)).toEqual([{ fr: "Sur place" }, { fr: "Deux" }, { fr: "Trois" }]);
    expect(page.page?.dress_looks).toEqual([]);
    expect(page.page?.cover_photo).toBe(`${wedding}/50000000-0000-0000-0000-000000000001.jpg`);
    expect(page.page?.venue_photo).toBeNull();
    expect(page.moments.map((m) => m.icon)).toEqual(["rings", null]);
    expect(guestPageTemplate(page)).toBe("medallion");
  });

  it("opens the classic design when nothing or something unknown is chosen", () => {
    expect(guestPageTemplate(null)).toBe("classic");
    expect(guestPageTemplate(EMPTY_GUEST_PAGE)).toBe("classic");
    expect(parseGuestPage({ page: { template: "brutalist" } }).page?.template).toBe("classic");
  });
});

describe("guestPaper", () => {
  it("is cotton board only when the link names it, the fine grain otherwise", () => {
    expect(guestPaper("cotton")).toBe("cotton");
    expect(guestPaper("grain")).toBe("grain");
    expect(guestPaper("cards")).toBe("cards");
    for (const other of [null, undefined, "", "Cotton", "Cards", "linen", ["cotton"], ["cards"]]) expect(guestPaper(other)).toBe("grain");
  });
});
