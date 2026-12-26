import { describe, expect, it } from "vitest";
import { cardDate, dayHead, dayInSentence, footDates } from "./dates";

describe("the card look's dates", () => {
  it("sets the day in large figures, in each language's order", () => {
    expect(cardDate("2027-06-12", "fr")).toEqual({ before: "samedi", day: "12", after: "juin 2027" });
    expect(cardDate("2027-06-12", "en")).toEqual({ before: "Saturday, June", day: "12", after: "2027" });
  });

  it("writes the first of the month \"1er\" in French, everywhere on the page", () => {
    expect(cardDate("2027-08-01", "fr").day).toBe("1er");
    expect(dayHead("2027-08-01", "fr")).toEqual({ weekday: "Dimanche", date: "1er août" });
    expect(dayInSentence("2027-08-01", "fr")).toBe("dimanche 1er août");
    expect(footDates(["2027-08-01", "2027-08-02"], "2027-08-01", "2027-08-02", "fr")).toBe("1er · 2 août 2027");
  });

  it("leaves the first of the month alone in English, and other days ending in 1", () => {
    expect(dayHead("2027-08-01", "en")).toEqual({ weekday: "Sunday", date: "August 1" });
    expect(dayInSentence("2027-08-11", "fr")).toBe("mercredi 11 août");
    expect(dayInSentence("2027-08-21", "fr")).toBe("samedi 21 août");
  });

  it("lists the days of a short wedding in one month", () => {
    const days = ["2027-06-11", "2027-06-12", "2027-06-13"];
    expect(footDates(days, days[0], days[2], "fr")).toBe("11 · 12 · 13 juin 2027");
    expect(footDates(days, days[0], days[2], "en")).toBe("June 11 · 12 · 13, 2027");
  });

  it("gives the range when the days cross a month, a year, or are many", () => {
    expect(footDates(["2027-07-31", "2027-08-01"], "2027-07-31", "2027-08-01", "fr")).toBe("31 juillet — 1er août 2027");
    expect(footDates(["2027-12-31", "2028-01-01"], "2027-12-31", "2028-01-01", "en")).toBe("December 31, 2027 — January 1, 2028");
    const five = [1, 2, 3, 4, 5].map((d) => `2027-06-0${d}`);
    expect(footDates(five, five[0], five[4], "fr")).toBe("1er — 5 juin 2027");
  });

  it("falls back on the wedding's dates without a programme, and says nothing without either", () => {
    expect(footDates([], "2027-06-12", null, "fr")).toBe("12 juin 2027");
    expect(footDates([], null, null, "fr")).toBeNull();
  });
});
