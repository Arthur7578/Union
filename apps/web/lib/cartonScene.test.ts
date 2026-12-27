import { describe, expect, it } from "vitest";
import {
  cardLineSize,
  cartonDrawings,
  ceremonyDay,
  dayHeadX,
  faqIcon,
  friezeLayout,
  openingAt,
  openingTimeline,
  venueLines,
  VENUE_END,
} from "./cartonScene";

describe("the carton's opening", () => {
  const tl = openingTimeline(8);

  it("goes from the date to the card, the venue, the programme, and the car leaving", () => {
    expect(openingAt(0, tl)).toEqual({ split: 0, photo: 0, flip: 0, leave: 0, venue: 0, pan: 0, travel: 0, exit: 0 });
    // The card has turned before it leaves, and left before the view slides.
    expect(openingAt(3.9, tl)).toMatchObject({ split: 1, photo: 1, flip: 1, leave: 0 });
    expect(openingAt(VENUE_END, tl)).toMatchObject({ leave: 1, venue: 1, pan: 0 });
    expect(openingAt(tl.panEnd, tl)).toMatchObject({ pan: 1, travel: 0 });
    expect(openingAt(tl.travelEnd, tl)).toMatchObject({ travel: 1, exit: 0 });
    expect(openingAt(tl.total, tl).exit).toBe(1);
  });

  it("scrolls longer for a longer programme, and ends on the venue without one", () => {
    expect(openingTimeline(12).total).toBeGreaterThan(tl.total);
    const none = openingTimeline(0);
    expect(none.total).toBe(VENUE_END);
    expect(openingAt(none.total, none)).toMatchObject({ venue: 1, pan: 0, travel: 0, exit: 0 });
  });
});

describe("the frieze", () => {
  it("places every moment in order, a wide one with more room, and stops on the last", () => {
    const l = friezeLayout([[false], [false, true]], 390, 844);
    const xs = l.days.flatMap((d) => d.stations);
    expect(xs.map((s) => s.x)).toEqual([...xs.map((s) => s.x)].sort((a, b) => a - b));
    expect(xs[2].width).toBeGreaterThan(xs[1].width);
    expect(l.days[1].start - l.days[0].end).toBeCloseTo(l.gap);
    expect(l.travel).toBeCloseTo(xs[2].x - 195);
    expect(l.trackWidth).toBeGreaterThan(xs[2].x);
  });

  it("keeps a day's heading between its first and last moments", () => {
    const day = { start: 100, end: 500, stations: [] };
    expect(dayHeadX(day, 100, 0)).toBe(150);
    expect(dayHeadX(day, 100, 300)).toBe(300);
    expect(dayHeadX(day, 100, 900)).toBe(450);
    // Narrower than its heading: centred.
    expect(dayHeadX({ ...day, end: 160 }, 100, 300)).toBe(130);
  });

  it("has a layout for a programme with nothing in it", () => {
    expect(friezeLayout([], 390, 844).travel).toBe(390);
  });
});

describe("what goes with the couple's words", () => {
  it("draws a moment from the couple's pick, else from its title", () => {
    expect(cartonDrawings("rings", "Le gâteau")).toEqual(["arch"]);
    expect(cartonDrawings(null, "La pièce montée")).toEqual(["cake"]);
    expect(cartonDrawings(null, "Arrivée des invités")).toEqual(["arrival"]);
    expect(cartonDrawings(null, "Brunch, piscine et beach-volley")).toEqual(["pool", "volley"]);
    expect(cartonDrawings(null, "Tournoi de volley")).toEqual(["volley"]);
    expect(cartonDrawings("party", "Volley de nuit")).toEqual(["party"]);
  });

  it("makes long names smaller on the card", () => {
    expect(cardLineSize("Léa", 17)).toBe(17);
    expect(cardLineSize("Maximilienne-Alexandrine", 17)).toBeLessThan(7);
    expect(cardLineSize("", 17)).toBe(17);
  });

  it("cuts the venue's line where the couple did, else by sentence", () => {
    expect(venueLines("Trois jours,\nensemble. Vraiment.")).toEqual(["Trois jours,", "ensemble. Vraiment."]);
    expect(venueLines("Un mas. Des oliviers !")).toEqual(["Un mas.", "Des oliviers !"]);
    expect(venueLines("")).toEqual([]);
  });

  it("finds a drawing for each question", () => {
    expect(faqIcon("Les enfants sont-ils invités ?")).toBe("people");
    expect(faqIcon("Une liste de mariage ?")).toBe("gift");
    expect(faqIcon("Où loger ?")).toBe("bed");
    expect(faqIcon("Is there a shuttle?")).toBe("car");
    expect(faqIcon("À qui s’adresser ?")).toBe("mail");
    expect(faqIcon("Et s’il pleut ?")).toBe("question");
  });
});

describe("the day on the card", () => {
  const day = (date: string, ...titles: string[]) => ({ date, moments: titles.map((title) => ({ icon: null, title })) });

  it("is the ceremony's, not the first day of the festivities", () => {
    expect(ceremonyDay([day("2027-06-11", "Pétanque"), day("2027-06-12", "Cocktail", "Cérémonie")], "2027-06-11")).toBe("2027-06-12");
  });

  it("prefers the main ceremony to the town hall, which still counts alone", () => {
    const civil = day("2027-06-04", "Cérémonie civile à la mairie");
    expect(ceremonyDay([civil, day("2027-06-12", "Cérémonie laïque")], "2027-06-04")).toBe("2027-06-12");
    expect(ceremonyDay([civil, day("2027-06-05", "Brunch")], "2027-06-04")).toBe("2027-06-04");
  });

  it("reads the drawing the couple picked, whatever the title", () => {
    const picked = { date: "2027-06-12", moments: [{ icon: "rings", title: "Le grand oui" }] };
    expect(ceremonyDay([day("2027-06-11", "Dîner"), picked], "2027-06-11")).toBe("2027-06-12");
  });

  it("falls back on the first day", () => {
    expect(ceremonyDay([day("2027-06-11", "Dîner")], "2027-06-11")).toBe("2027-06-11");
    expect(ceremonyDay([], null)).toBeNull();
  });
});
