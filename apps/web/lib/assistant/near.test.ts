import { describe, expect, it } from "vitest";
import { nearNames } from "./near";

describe("a vendor's name close to one already there", () => {
  const known = ["Fleurs & Co", "Traiteur Martin", "DJ Max"];
  it.each([
    ["Fleurs and Co", ["Fleurs & Co"]],
    ["Fleurs et Co", ["Fleurs & Co"]],
    ["Fleurs", ["Fleurs & Co"]],
    ["fleurs-co", ["Fleurs & Co"]],
    ["Traiteur Martins", ["Traiteur Martin"]],
    ["Martin", ["Traiteur Martin"]],
    ["DJ Mix", ["DJ Max"]],
    ["Traiteur Dupont", []],
    ["Zoé", []],
    ["&", []],
  ])("%s", (typed, near) => expect(nearNames(typed, known)).toEqual(near));
});
