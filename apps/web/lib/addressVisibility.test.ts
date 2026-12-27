import { describe, expect, it } from "vitest";
import { addressVisibilityGap, type VenueAddress } from "@union/shared";

const empty: VenueAddress = {
  venue_name: null,
  address_line: null,
  address_postal_code: null,
  address_city: null,
  address_area: null,
  address_country: null,
};
const complete: VenueAddress = {
  venue_name: "Wildflower Barn",
  address_line: "12 Orchard Rd",
  address_postal_code: "97031",
  address_city: "Hood River",
  address_area: "Oregon",
  address_country: "United States",
};

describe("addressVisibilityGap", () => {
  it("lets any address share nothing", () => {
    expect(addressVisibilityGap("hidden", empty)).toBeNull();
  });

  it("accepts every tier once the address is complete", () => {
    for (const tier of ["area", "partial", "venue", "full"] as const) {
      expect(addressVisibilityGap(tier, complete)).toBeNull();
    }
  });

  it("needs an area and a country for 'area'", () => {
    expect(addressVisibilityGap("area", { ...empty, address_area: "Oregon" })).toBe("area");
    expect(addressVisibilityGap("area", { ...empty, address_country: "US" })).toBe("area");
    expect(addressVisibilityGap("area", { ...empty, address_area: "Oregon", address_country: "US" })).toBeNull();
  });

  it("needs the venue's name and its town for 'venue', not the street", () => {
    const town = { ...empty, address_city: "Trets", address_postal_code: "13530" };
    expect(addressVisibilityGap("venue", town)).toBe("venue");
    expect(addressVisibilityGap("venue", { ...town, venue_name: "Domaine" })).toBeNull();
  });

  it("needs a city and a postal code for 'partial'", () => {
    expect(addressVisibilityGap("partial", { ...empty, address_city: "Hood River" })).toBe("partial");
    expect(addressVisibilityGap("partial", { ...empty, address_city: "Hood River", address_postal_code: "97031" })).toBeNull();
  });

  it("needs the venue name, street, city and postal code for 'full', and blanks don't count", () => {
    expect(addressVisibilityGap("full", { ...complete, venue_name: "  " })).toBe("full");
    expect(addressVisibilityGap("full", { ...complete, address_line: null })).toBe("full");
    expect(addressVisibilityGap("full", { ...complete, address_area: null, address_country: null })).toBeNull();
  });
});
