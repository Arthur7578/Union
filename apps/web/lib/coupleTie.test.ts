import { describe, expect, it } from "vitest";
import { TIE_OPTIONS, tieColumns, tieValue } from "@/components/CoupleTieField";
import { en } from "@/lib/i18n/dictionaries/en";
import { fr } from "@/lib/i18n/dictionaries/fr";

describe("family tie field", () => {
  it("goes from the record to the field and back, never half set", () => {
    for (const { kind, to } of TIE_OPTIONS) {
      const columns = { couple_tie: kind, couple_tie_to: to };
      expect(tieColumns(tieValue(columns))).toEqual(columns);
    }
    expect(tieValue({ couple_tie: "parent", couple_tie_to: null })).toBe("");
    expect(tieColumns("")).toEqual({ couple_tie: null, couple_tie_to: null });
  });
  it("offers 'both' only for a child or another relative", () => {
    expect(TIE_OPTIONS.filter((t) => t.to === "both").map((t) => t.kind)).toEqual(["child", "family"]);
  });
  it("names the tie in both languages, with French elision", () => {
    expect(en.guests.tie.of.sibling("Maya")).toBe("Brother or sister of Maya");
    expect(fr.guests.tie.of.parent("Inès")).toBe("Parent d’Inès");
    expect(fr.guests.tie.of.child(fr.guests.tie.both("Inès", "Alex"))).toBe("Enfant d’Inès et d’Alex");
    expect(fr.guests.tie.partner(1)).toBe("Partenaire 1");
    expect(en.guests.tie.of.child(en.guests.tie.both("Maya", en.guests.tie.partner(2)))).toBe("Child of Maya and Partner 2");
    for (const kind of ["sibling", "grandparent", "family"] as const) expect(fr.guests.tie.of[kind]("Léo")).toMatch(/de Léo$/);
  });
});
