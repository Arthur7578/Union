/**
 * What guests see of the venue (`weddings.address_visibility`) only works when
 * the address has the parts that tier shows. The tier is set in Guests ›
 * Invitation and the address in You › Your wedding, so both screens check the
 * pair with this one rule.
 */
export type AddressVisibility = "hidden" | "area" | "partial" | "venue" | "full";

export type VenueAddress = {
  venue_name: string | null;
  address_line: string | null;
  address_postal_code: string | null;
  address_city: string | null;
  address_area: string | null;
  address_country: string | null;
};

export const ADDRESS_VISIBILITIES: readonly AddressVisibility[] = ["hidden", "area", "partial", "venue", "full"];

const filled = (v: string | null | undefined) => Boolean(v && v.trim());

/**
 * The tier the address cannot support yet, or null when it can: "area" needs
 * an area and a country; "partial" a city and a postal code; "venue" the
 * same and the venue's name; "full" the street as well.
 */
export function addressVisibilityGap(
  visibility: AddressVisibility,
  address: VenueAddress,
): Exclude<AddressVisibility, "hidden"> | null {
  switch (visibility) {
    case "hidden":
      return null;
    case "area":
      return filled(address.address_area) && filled(address.address_country) ? null : "area";
    case "partial":
      return filled(address.address_postal_code) && filled(address.address_city) ? null : "partial";
    case "venue":
      return filled(address.venue_name) && filled(address.address_postal_code) && filled(address.address_city) ? null : "venue";
    case "full":
      return filled(address.venue_name) &&
        filled(address.address_line) &&
        filled(address.address_postal_code) &&
        filled(address.address_city)
        ? null
        : "full";
  }
}
