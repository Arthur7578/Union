/**
 * Margot's artwork for the medallion template, served from
 * public/templates/medallion. The guest page shows it wherever the couple
 * has not given a photo of their own; the organiser's editor shows the same
 * defaults, so what they see there is what their guests get.
 */
export const MEDALLION_ART = {
  /** The medallion's oval, behind "Save the date". */
  cover: "/templates/medallion/venue-field.webp",
  /** The venue's oval in the opening, where the car's road runs. */
  venueRoad: "/templates/medallion/venue-road.webp",
  /** The venue's picture in the venue section. */
  venueField: "/templates/medallion/venue-field.webp",
  car: "/templates/medallion/car.webp",
  stamp: "/templates/medallion/stamp.webp",
} as const;
