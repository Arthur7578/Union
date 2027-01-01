import { describe, expect, it } from "vitest";
import { parseGuestPage } from "@union/shared";
import { voyageContent } from "./content";

type Input = Parameters<typeof voyageContent>[0];

const wedding = (over: Record<string, unknown> = {}) =>
  ({
    partner_one: "Margot", partner_two: "Arthur", first_day: "2027-06-11", last_day: "2027-06-13",
    venue_name: "Bastide de Valombrelle", address_visibility: "venue",
    address: { line: "12 chemin des Oliviers", postal_code: "13100", city: "Aix-en-Provence", area: null, country: "France" },
    faire_part_copy: {}, ...over,
  }) as unknown as Input["wedding"];

const moment = (id: string, day: string, starts_at: string | null, title: unknown, icon: string | null = null) => ({ id, day, starts_at, title, icon });
const read = (page: Record<string, unknown> = {}, rest: Record<string, unknown> = {}, w = wedding()) =>
  voyageContent({ wedding: w, guest_page: parseGuestPage({ page: { template: "voyage", ...page }, moments: [], faq: [], stays: [], ...rest }) });

describe("what the couple writes, on the voyage's drawings", () => {
  it("takes only what is written in French: the rest keeps Margot's words", () => {
    const c = read({ travel_car: { en: "Free parking" }, travel_train: { fr: "Gare Saint-Charles" }, dress_code: { en: "Garden" }, dress_note: { fr: " Le blanc " }, venue_intro: { fr: "Trois jours." } });
    expect(c.trajets).toEqual({ auto: undefined, train: "Gare Saint-Charles", avion: undefined });
    expect(c.tenue).toEqual({ code: undefined, note: "Le blanc" });
    expect(c.lieu.intro).toBe("Trois jours.");
    expect(c.moments).toEqual([]);
  });

  it("fills the card with their own lines, never with Union's default ones", () => {
    expect(read().carte).toEqual({ celebration: undefined, dates: undefined, place: undefined, mot: undefined });
    const own = read({}, {}, wedding({ faire_part_copy: { front_dates: { fr: "{{dates_spoken}}" }, hope: { en: "We hope" }, moments: { fr: "Tu comptes." } } }));
    expect(own.carte).toEqual({ celebration: undefined, dates: "du 11 au 13 juin 2027", place: "Tu comptes.", mot: undefined });
  });

  it("shows of the address what the couple shows their guests", () => {
    const at = (address_visibility: string) => read({}, {}, wedding({ address_visibility })).lieu;
    expect(at("full")).toMatchObject({ nom: "Bastide de Valombrelle", adresse: "12 chemin des Oliviers, 13100 Aix-en-Provence" });
    expect(at("venue").adresse).toBe("13100 Aix-en-Provence");
    expect(at("partial")).toMatchObject({ nom: undefined, adresse: "13100 Aix-en-Provence" });
    expect(at("hidden")).toMatchObject({ nom: undefined, adresse: "" });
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
      { scene: "petanque", jour: "Vendredi 11 juin", heure: "18h", titre: "Pétanque et diner" },
      { scene: "arche", jour: "Samedi 12 juin", heure: "17h", titre: "Cérémonie" },
      { scene: "table", jour: "Samedi 12 juin", heure: "20h30", titre: "Dîner et fête" },
      { scene: "volley", jour: "Dimanche 13 juin", heure: undefined, titre: "Brunch, piscine et beach-volley" },
    ]);
  });

  it("keeps all four scenes when some have no moment, and follows the picture chosen", () => {
    const moments = [
      moment("1", "2027-06-12", "15:00", { fr: "On dit oui" }, "rings"),
      moment("2", "2027-06-12", "10:00", { en: "Dinner" }),
      // Before the day of the vows: the road does not go back.
      moment("3", "2027-06-11", "20:00", { fr: "Dîner de bienvenue" }),
    ];
    const jour = "Samedi 12 juin";
    expect(read({}, { moments }).moments).toEqual([
      { scene: "petanque", jour },
      { scene: "arche", jour, heure: "15h", titre: "On dit oui" },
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
});
