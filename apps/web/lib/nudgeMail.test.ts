import { describe, expect, it } from "vitest";
import { MAILTO_MAX_LENGTH, nudgeBatches } from "./nudgeMail";

const guests = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `g${i}`, email: `prenom.nom${i}@gmail.com` }));
const body = "Bonjour,\n\nPour retrouver votre invitation, ouvrez https://union.example/join/abcd1234 et tapez votre prénom.\nMerci !\nMargot & Arthur";

describe("nudgeBatches", () => {
  it("puts a short list in one email, every guest in Bcc", () => {
    const [only, ...rest] = nudgeBatches(guests(10), "Un petit rappel", body);
    expect(rest).toEqual([]);
    expect(only.guests).toHaveLength(10);
    expect(only.mailto).toMatch(/^mailto:\?bcc=prenom\.nom0@gmail\.com,prenom\.nom1@gmail\.com,/);
    expect(decodeURIComponent(only.mailto)).toContain("/join/abcd1234");
  });

  it("splits a long list so no link passes the length mail apps cut at, losing nobody", () => {
    const batches = nudgeBatches(guests(150), "Un petit rappel", body);
    expect(batches.length).toBeGreaterThan(1);
    for (const b of batches) expect(b.mailto.length).toBeLessThanOrEqual(MAILTO_MAX_LENGTH);
    expect(batches.flatMap((b) => b.guests.map((g) => g.id))).toEqual(guests(150).map((g) => g.id));
  });

  it("keeps each email's subject and body", () => {
    for (const b of nudgeBatches(guests(150), "Un petit rappel", body)) {
      expect(decodeURIComponent(b.mailto)).toContain("subject=Un petit rappel");
      expect(decodeURIComponent(b.mailto)).toContain("Margot & Arthur");
    }
  });

  it("escapes what could break the link, but not the @", () => {
    const [b] = nudgeBatches([{ email: "a+b&c@x.fr" }], "s", "b");
    expect(b.mailto).toContain("bcc=a%2Bb%26c@x.fr&subject=");
  });

  it("gives a guest a link of their own even when the text alone is long", () => {
    const batches = nudgeBatches(guests(2), "s", "x".repeat(3000));
    expect(batches.map((b) => b.guests.length)).toEqual([1, 1]);
  });

  it("returns no email for no guest", () => {
    expect(nudgeBatches([], "s", "b")).toEqual([]);
  });
});
