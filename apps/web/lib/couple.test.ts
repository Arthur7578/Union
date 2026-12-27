import { describe, expect, it } from "vitest";
import { couplePeople, isOneOfCouple, isOtherName, nameOnWedding, ownerFirstName, partnerFirstName, shouldAskName } from "@union/shared";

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

describe("nameOnWedding", () => {
  const wedding = { ...names("Margot", "Arthur"), owner_partner: 2, owner_id: "arthur", partner_collaborator_id: "c-margot" };
  const me = (userId: string | null, collaboratorId: string | null = null, profileName: string | null = null) => ({ userId, collaboratorId, profileName });

  it("names the owner and their linked partner by their own first names", () => {
    expect(partnerFirstName(wedding)).toBe("Margot");
    expect(partnerFirstName({ ...names("Arthur", "Margot"), owner_partner: 1 })).toBe("Margot");
    expect(nameOnWedding(wedding, me("arthur"))).toBe("Arthur");
    expect(nameOnWedding(wedding, me("margot", "c-margot"))).toBe("Margot");
  });

  it("never gives another co-organiser a name of the couple", () => {
    expect(nameOnWedding(wedding, me("sam", "c-sam"))).toBeNull();
    expect(nameOnWedding(wedding, me("sam", "c-sam", " Sam "))).toBe("Sam");
    expect(nameOnWedding({ ...wedding, partner_collaborator_id: null }, me("margot", null))).toBeNull();
  });

  it("knows who is one of the couple by their account, not by their name", () => {
    expect(isOneOfCouple(wedding, me("arthur"))).toBe(true);
    expect(isOneOfCouple(wedding, me("margot", "c-margot"))).toBe(true);
    expect(isOneOfCouple(wedding, me("sam", "c-sam", "Arthur"))).toBe(false);
    expect(isOneOfCouple({ ...wedding, partner_collaborator_id: null }, me("sam", null))).toBe(false);
  });

  it("falls back to the profile when the wedding has no name, or there is no wedding", () => {
    expect(nameOnWedding({ ...wedding, partner_two: null }, me("arthur", null, "Art"))).toBe("Art");
    expect(nameOnWedding(null, me("arthur", null, "Art"))).toBe("Art");
  });
});

describe("shouldAskName", () => {
  it("asks only someone known not to be one of the couple, and with no name", () => {
    expect(shouldAskName(null, false)).toBe(true);
    expect(shouldAskName("  ", false)).toBe(true);
    expect(shouldAskName("Sam", false)).toBe(false);
    expect(shouldAskName(null, true)).toBe(false);
    expect(shouldAskName(null, null)).toBe(false);
  });
});
