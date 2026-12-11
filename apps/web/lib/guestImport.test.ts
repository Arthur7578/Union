import { describe, expect, it } from "vitest";
import { likelyAlreadyListed, parseGuestList } from "@union/shared";

const names = (text: string) =>
  parseGuestList(text).guests.map((g) => [g.first_name, g.last_name, g.email, g.phone, g.group]);

describe("parseGuestList: a pasted list", () => {
  it("reads one guest per line, splitting the first name from the rest", () => {
    expect(names("Léa Martin\nHugo\nAnne-Sophie de La Tour")).toEqual([
      ["Léa", "Martin", null, null, null],
      ["Hugo", null, null, null, null],
      ["Anne-Sophie", "de La Tour", null, null, null],
    ]);
  });

  it("finds the email and the phone in any order", () => {
    expect(names("Léa Martin, lea@x.fr, 06 12 34 56 78\nHugo Roy, +33 6 98 76 54 32, hugo@x.fr")).toEqual([
      ["Léa", "Martin", "lea@x.fr", "06 12 34 56 78", null],
      ["Hugo", "Roy", "hugo@x.fr", "+33 6 98 76 54 32", null],
    ]);
  });

  it("drops bullets, numbering and blank lines, as a list from Notes or WhatsApp has", () => {
    expect(names("- Léa Martin\n\n• Hugo Roy\n3. Inès\n12) Noé Petit\n   ")).toEqual([
      ["Léa", "Martin", null, null, null],
      ["Hugo", "Roy", null, null, null],
      ["Inès", null, null, null, null],
      ["Noé", "Petit", null, null, null],
    ]);
  });

  it("reads columns copied from a spreadsheet, first name then last name", () => {
    expect(names("Léa\tMartin\tlea@x.fr\nHugo\tRoy\t")).toEqual([
      ["Léa", "Martin", "lea@x.fr", null, null],
      ["Hugo", "Roy", null, null, null],
    ]);
  });

  it("skips a line with no name, saying which", () => {
    const parsed = parseGuestList("Léa Martin\nlea@x.fr\n06 12 34 56 78");
    expect(parsed.guests).toHaveLength(1);
    expect(parsed.skipped).toEqual([
      { line: 2, text: "lea@x.fr", reason: "noName" },
      { line: 3, text: "06 12 34 56 78", reason: "noName" },
    ]);
  });

  it("keeps each guest's line number, blank lines counted", () => {
    expect(parseGuestList("Léa\n\nHugo").guests.map((g) => g.line)).toEqual([1, 3]);
  });

  it("returns nothing for an empty box", () => {
    expect(parseGuestList("  \n \n")).toEqual({ guests: [], skipped: [] });
  });
});

describe("parseGuestList: a table with a header", () => {
  it("maps English headers, in any order", () => {
    expect(names("Email,Last name,First name,Group\nlea@x.fr,Martin,Léa,Family\n,Roy,Hugo,")).toEqual([
      ["Léa", "Martin", "lea@x.fr", null, "Family"],
      ["Hugo", "Roy", null, null, null],
    ]);
  });

  it("maps French headers with semicolons, as French Excel saves CSV", () => {
    expect(names("\uFEFFPrénom;Nom;Téléphone;E-mail\nLéa;Martin;06 12 34 56 78;lea@x.fr")).toEqual([
      ["Léa", "Martin", "lea@x.fr", "06 12 34 56 78", null],
    ]);
  });

  it("splits a single name column, including a lone French Nom", () => {
    expect(names("Name,Email\nLéa Martin,lea@x.fr")).toEqual([["Léa", "Martin", "lea@x.fr", null, null]]);
    expect(names("Nom;Mail\nLéa Martin;lea@x.fr")).toEqual([["Léa", "Martin", "lea@x.fr", null, null]]);
  });

  it("honours quoted cells holding the separator", () => {
    expect(names('First name,Last name,Group\nLéa,"Martin, Jr","Friends, climbing"')).toEqual([
      ["Léa", "Martin, Jr", null, null, "Friends, climbing"],
    ]);
  });

  it("doesn't take a first row of guests for a header", () => {
    expect(names("Léa Martin,lea@x.fr\nHugo Roy,hugo@x.fr")).toHaveLength(2);
  });
});

describe("likelyAlreadyListed", () => {
  const imported = parseGuestList("Léa Martin, lea@x.fr\nLEA MARTIN\nHugo Roy, HUGO@x.fr\nInès Petit\nInès Petit").guests;

  it("flags the same email or the same full name, ignoring case and accents", () => {
    const existing = [{ first_name: "Lea", last_name: "Martin" }, { first_name: "Hugues", last_name: "R", email: "hugo@x.fr" }];
    expect([...likelyAlreadyListed(imported, existing)].sort()).toEqual([1, 2, 3, 5]);
  });

  it("flags a guest listed twice in the same import, keeping the first", () => {
    expect([...likelyAlreadyListed(imported, [])].sort()).toEqual([2, 5]);
  });
});
