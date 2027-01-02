import { describe, expect, it } from "vitest";
import { parseGuestPage } from "@union/shared";
import { provenceContent } from "./content";

type Input = Parameters<typeof provenceContent>[0];

const wedding = (over: Record<string, unknown> = {}) =>
  ({
    partner_one: "Margot", partner_two: "Arthur", first_day: "2027-06-11", last_day: "2027-06-13",
    venue_name: "Bastide de Valombrelle", address_visibility: "venue",
    address: { line: "12 chemin des Oliviers", postal_code: "13100", city: "Aix-en-Provence", area: null, country: "France" },
    faire_part_copy: {}, ...over,
  }) as unknown as Input["wedding"];

const moment = (id: string, day: string, starts_at: string | null, title: unknown, icon: string | null = null) => ({ id, day, starts_at, title, icon });
const read = (page: Record<string, unknown> = {}, rest: Record<string, unknown> = {}, w = wedding(), locale: "fr" | "en" = "fr") =>
  provenceContent({ wedding: w, guest_page: parseGuestPage({ page: { template: "provence", ...page }, moments: [], faq: [], stays: [], ...rest }) }, locale);

describe("what the couple writes, on Provence's drawings", () => {
  it("takes only what is written in the guest's language: the rest keeps Margot's words", () => {
    const c = read({ travel_car: { en: "Free parking" }, travel_train: { fr: "Gare Saint-Charles" }, dress_code: { en: "Garden" }, dress_note: { fr: " Le blanc " }, venue_intro: { fr: "Trois jours." } });
    expect(c.trajets).toEqual({ auto: undefined, train: "Gare Saint-Charles", avion: undefined });
    expect(c.tenue).toEqual({ code: undefined, note: "Le blanc", couleurs: [] });
    expect(c.lieu.intro).toBe("Trois jours.");
    expect(c.moments).toEqual([]);
  });

  it("fills the card with their own lines, never with Union's default ones", () => {
    expect(read().carte).toEqual({ celebration: undefined, dates: undefined, place: undefined, mot: undefined });
    const own = read({}, {}, wedding({ faire_part_copy: { front_dates: { fr: "{{dates_spoken}}" }, hope: { en: "We hope" }, moments: { fr: "Tu comptes." } } }));
    expect(own.carte).toEqual({ celebration: undefined, dates: "du 11 au 13 juin 2027", place: "Tu comptes.", mot: undefined });
  });

  it("takes the reply's title, sentence and answers from the RSVP form, in the guest's language", () => {
    const rsvp_form = { title: { fr: "Votre présence" }, subtitle: null, label_attending: { fr: "Je serai là !" }, label_maybe: { en: "Maybe" }, label_declined: { fr: " Je ne pourrai pas venir " } };
    const c = provenceContent({ wedding: wedding(), guest_page: parseGuestPage({ page: { template: "provence" } }), rsvp_form } as unknown as Input, "fr");
    expect(c.reponse).toEqual({ titre: "Votre présence", phrase: undefined, oui: "Je serai là !", peut: undefined, non: "Je ne pourrai pas venir" });
    expect(read().reponse).toEqual({});
  });

  it("puts their own sentences where the drawing says Margot's", () => {
    const look_words = { yes_title: { fr: "Youpi !", en: "Yay!" }, drive_line: { fr: "Touche tout" }, unknown: { fr: "x" } };
    expect(read({ look_words }).mots).toMatchObject({ "On a hâte de te voir !": "Youpi !", "Touche les étiquettes<br>pour tout découvrir.": "Touche tout" });
    const en = read({ look_words }, {}, wedding(), "en").mots;
    expect(en["On a hâte de te voir !"]).toBe("Yay!");
    expect(en).not.toHaveProperty("Touche les étiquettes<br>pour tout découvrir.");
  });

  it("says until when a reply can change from the form's closing date", () => {
    const answer = (closes_at: string | null, locale: "fr" | "en") =>
      provenceContent({ wedding: wedding(), guest_page: parseGuestPage({ page: { template: "provence" } }), rsvp_form: { closes_at } } as unknown as Input, locale).mots["Oui, jusqu’au 12 mai 2027."];
    expect(answer("2027-01-31T22:59:59+00:00", "fr")).toBe("Oui, jusqu’au 31 janvier 2027.");
    expect(answer("2027-01-31T22:59:59+00:00", "en")).toBe("Yes, until 31 January 2027.");
    expect(answer(null, "en")).toBe("Yes, at any time.");
  });

  it("writes their names and dates from the wedding, not from the drawing", () => {
    expect(read().mots).toEqual({ "Margot et Arthur": "Margot et Arthur", "À Margot &amp; Arthur": "À Margot & Arthur", "Du 11 au 13 juin 2027": "Du 11 au 13 juin 2027", "11, 12 et 13 juin 2027": "11, 12 et 13 juin 2027", "Oui, jusqu’au 12 mai 2027.": "Oui, à tout moment." });
    const dates = (first_day: string, last_day: string | null, locale: "fr" | "en" = "fr") => {
      const m = read({}, {}, wedding({ first_day, last_day }), locale).mots;
      return [m["Du 11 au 13 juin 2027"], m["11, 12 et 13 juin 2027"]];
    };
    expect(dates("2027-06-11", "2027-06-13", "en")).toEqual(["11 to 13 June 2027", "11, 12 and 13 June 2027"]);
    expect(dates("2027-09-18", null)).toEqual(["Le 18 septembre 2027", "18 septembre 2027"]);
    expect(dates("2027-07-30", "2027-08-01")).toEqual(["Du 30 juillet au 1er août 2027", "Du 30 juillet au 1er août 2027"]);
    expect(dates("2027-08-01", "2027-08-02")).toEqual(["Du 1er au 2 août 2027", "1er et 2 août 2027"]);
  });

  it("counts the days to their ceremony, by the clock in Paris", () => {
    const at = (day: string, hour: string | null) => read({}, { moments: [moment("m1", day, hour, { fr: "La cérémonie" })] });
    expect(at("2027-06-12", "17:00").ceremonie).toBe(Date.UTC(2027, 5, 12, 15));
    expect(at("2027-12-04", "16:30").ceremonie).toBe(Date.UTC(2027, 11, 4, 15, 30));
    expect(at("2027-06-12", null).ceremonie).toBe(Date.UTC(2027, 5, 12, 15));
    expect(at("2027-09-18", "17:00").mots["12 juin 2027"]).toBe("18 septembre 2027");
    // Several days and no ceremony: nothing is guessed.
    expect(read().ceremonie).toBeUndefined();
  });

  it("hangs one piece of linen per colour of their palette, named in the guest's language", () => {
    const palette = [{ color: "#A4AE8F", name: { fr: "Sauge", en: "Sage" } }, { color: "#DB9468", name: { fr: "Terre" } }, { color: "#000000" }];
    expect(read({ palette }, {}, wedding(), "en").tenue.couleurs).toEqual([{ c: "#A4AE8F", n: "Sage" }, { c: "#DB9468", n: undefined }, { c: "#000000", n: undefined }]);
    expect(read().tenue.couleurs).toEqual([]);
  });

  it("fills the sheet in the glove box with their questions, and leaves it shut when they turn it off", () => {
    const faq = [
      { id: "q1", question: { fr: "Un cadeau ?", en: "A gift?" }, answer: { fr: " Une urne. ", en: "A box." } },
      { id: "q2", question: { fr: "Les enfants ?" }, answer: { en: "Adults first." } },
    ];
    // An answer missing in the guest's language: the question stays out.
    expect(read({}, { faq }).faq).toEqual([{ q: "Un cadeau ?", r: "Une urne." }]);
    expect(read({}, { faq }, wedding(), "en").faq).toEqual([{ q: "A gift?", r: "A box." }]);
    // Nothing written: the drawing's own questions.
    expect(read().faq).toEqual([]);
    expect(read({}, { faq }, wedding({ guest_modules: { faq: false } })).faq).toBeNull();
    // The other switches have no say here.
    expect(read({}, {}, wedding({ guest_modules: { weekend: false } })).faq).toEqual([]);
  });

  it("shows of the address what the couple shows their guests", () => {
    const at = (address_visibility: string) => read({}, {}, wedding({ address_visibility })).lieu;
    expect(at("full")).toMatchObject({ nom: "Bastide de Valombrelle", adresse: "12 chemin des Oliviers, 13100 Aix-en-Provence" });
    expect(at("venue").adresse).toBe("13100 Aix-en-Provence");
    expect(at("partial")).toMatchObject({ nom: undefined, adresse: "13100 Aix-en-Provence" });
    expect(at("hidden")).toMatchObject({ nom: undefined, adresse: "" });
    const area = { line: null, postal_code: null, city: null, area: "Provence", country: "France" };
    expect(read({}, {}, wedding({ address_visibility: "area", address: area })).lieu).toMatchObject({ nom: undefined, adresse: "Provence", montre: "area" });
  });

  it("gives each drawn scene its moment, and says nothing of the others", () => {
    const moments = [
      moment("1", "2027-06-11", "18:00:00", { fr: "Pétanque et diner" }),
      moment("2", "2027-06-12", "16:00:00", { fr: "Arrivée des invités" }),
      moment("3", "2027-06-12", "17:00:00", { fr: "Cérémonie" }),
      moment("4", "2027-06-12", "18:00:00", { fr: "Cocktail" }),
      moment("5", "2027-06-12", "20:30:00", { fr: "Dîner" }),
      moment("6", "2027-06-12", "23:00:00", { fr: "Le gâteau" }),
      moment("7", "2027-06-12", "23:30:00", { fr: "La fête" }),
      moment("8", "2027-06-13", null, { fr: "Brunch, piscine et beach-volley" }),
    ];
    expect(read({}, { moments }).moments).toEqual([
      { scene: "petanque", jour: "Vendredi 11 juin", titre: "Pétanque et diner" },
      { scene: "arche", jour: "Samedi 12 juin", titre: "Cérémonie" },
      { scene: "table", jour: "Samedi 12 juin", titre: "Dîner et fête" },
      { scene: "volley", jour: "Dimanche 13 juin", titre: "Brunch, piscine et beach-volley" },
    ]);
  });

  it("keeps all four scenes when some have no moment, and follows the picture chosen", () => {
    const moments = [
      moment("1", "2027-06-12", "15:00", { fr: "On dit oui" }, "rings"),
      moment("2", "2027-06-12", "10:00", { fr: "Arrivée" }),
      // Before the day of the vows: the road does not go back.
      moment("3", "2027-06-11", "20:00", { fr: "Dîner de bienvenue" }),
    ];
    const jour = "Samedi 12 juin";
    expect(read({}, { moments }).moments).toEqual([
      { scene: "petanque", jour },
      { scene: "arche", jour, titre: "On dit oui" },
      { scene: "table", jour },
      { scene: "volley", jour },
    ]);
  });

  it("puts a place's text on the card that bears its name, and on no other", () => {
    const stays = [
      { id: "a", name: "Hotel", guest_name: { fr: "Hôtel Mount Ventùri" }, guest_text: { fr: "Dix chambres." } },
      { id: "b", name: "Maison de famille", guest_text: { fr: "Pour la famille." } },
      { id: "c", name: "Au domaine" },
    ];
    expect(read({}, { stays }).dormir).toEqual({ venturi: "Dix chambres." });
  });

  it("in English, takes the English texts and leaves the French ones out", () => {
    const moments = [
      moment("1", "2027-06-11", "18:00", { fr: "Pétanque et dîner", en: "Pétanque and dinner" }),
      moment("2", "2027-06-12", "17:00", { fr: "Cérémonie", en: "Ceremony" }),
      moment("3", "2027-06-12", "20:30", { fr: "Dîner", en: "Dinner" }),
      moment("4", "2027-06-12", "23:30", { fr: "La fête", en: "The party" }),
      // Named in French only: still said, rather than a scene without a name.
      moment("5", "2027-06-13", null, { fr: "Brunch" }),
    ];
    const stays = [{ id: "a", name: "Hotel", guest_name: { fr: "Hôtel Vallée de l'Arc" }, guest_text: { fr: "Dix chambres.", en: "Ten rooms." } }];
    const c = read({ travel_car: { en: "Free parking" }, dress_code: { fr: "Jardin" } }, { moments, stays }, wedding(), "en");
    expect(c.trajets.auto).toBe("Free parking");
    expect(c.tenue.code).toBeUndefined();
    expect(c.dormir).toEqual({ arc: "Ten rooms." });
    expect(c.moments).toEqual([
      { scene: "petanque", jour: "Friday 11 June", titre: "Pétanque and dinner" },
      { scene: "arche", jour: "Saturday 12 June", titre: "Ceremony" },
      { scene: "table", jour: "Saturday 12 June", titre: "Dinner and party" },
      { scene: "volley", jour: "Sunday 13 June", titre: "Brunch" },
    ]);
  });
});
