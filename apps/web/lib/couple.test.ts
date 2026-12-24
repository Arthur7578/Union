import { describe, expect, it } from "vitest";
import { couplePeople, isOtherName, ownerFirstName } from "@union/shared";

const names = (partner_one: string | null, partner_two: string | null) => ({ partner_one, partner_two });

describe("ownerFirstName", () => {
  it("follows the owner when the order changes", () => {
    expect(ownerFirstName({ ...names("Arthur", "Margot"), owner_partner: 1 })).toBe("Arthur");
    expect(ownerFirstName({ ...names("Margot", "Arthur"), owner_partner: 2 })).toBe("Arthur");
  });

  it("reads the first name when nothing says who the owner is, and null without a name", () => {
    expect(ownerFirstName(names(" Arthur ", "Margot"))).toBe("Arthur");
    expect(ownerFirstName({ ...names("Margot", " "), owner_partner: 2 })).toBeNull();
    expect(ownerFirstName(null)).toBeNull();
  });
});

describe("couplePeople", () => {
  it("gives each person their place, their account and their own guests", () => {
    expect(couplePeople({ ...names("Margot", " Arthur "), owner_partner: 2 }, ["one", "two", "one", "both", null])).toEqual([
      { slot: "partner_one", name: "Margot", isOwner: false, ties: 2 },
      { slot: "partner_two", name: "Arthur", isOwner: true, ties: 1 },
    ]);
  });

  it("takes the first as the owner by default, and keeps a missing name empty", () => {
    expect(couplePeople(names("Arthur", ""), [])).toEqual([
      { slot: "partner_one", name: "Arthur", isOwner: true, ties: 0 },
      { slot: "partner_two", name: null, isOwner: false, ties: 0 },
    ]);
  });
});

describe("isOtherName", () => {
  it("recognises the other partner's name, whatever the case and spaces", () => {
    expect(isOtherName(" margot ", "Margot")).toBe(true);
    expect(isOtherName("Margaux", "Margot")).toBe(false);
    expect(isOtherName("", null)).toBe(false);
  });
});
