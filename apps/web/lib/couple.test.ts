import { describe, expect, it } from "vitest";
import { isNameSwap, ownerFirstName } from "@union/shared";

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

describe("isNameSwap", () => {
  it("recognises the same two names the other way round", () => {
    expect(isNameSwap(names("Arthur", "Margot"), names("Margot ", "Arthur"))).toBe(true);
  });

  it("is not a swap when a name changes, is missing, or both are the same", () => {
    expect(isNameSwap(names("Arthur", "Margot"), names("Arthur", "Margot"))).toBe(false);
    expect(isNameSwap(names("Arthur", "Margot"), names("Margaux", "Arthur"))).toBe(false);
    expect(isNameSwap(names("Arthur", "Margot"), names("Margot", "Art"))).toBe(false);
    expect(isNameSwap(names("Arthur", null), names(null, "Arthur"))).toBe(false);
    expect(isNameSwap(names("Sam", "Sam"), names("Sam", "Sam"))).toBe(false);
  });
});
