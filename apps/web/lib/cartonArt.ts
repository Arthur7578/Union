/**
 * Margot's artwork for the carton template, served from
 * public/templates/carton. Nothing here is shared with another template's
 * folder, so either can go without breaking the other. `cover` stands in for
 * the couple's portrait until they send theirs; the organiser's editor shows
 * the same default.
 */
const DIR = "/templates/carton";

export const CARTON_ART = {
  /** The photo's oval, before it turns into the card. */
  cover: `${DIR}/cover.webp`,
  /** The oval card, blank: the couple's names and date are set on it. */
  card: `${DIR}/card.webp`,
  landscape: `${DIR}/landscape.webp`,
  car: `${DIR}/car.webp`,
  train: `${DIR}/train.webp`,
  plane: `${DIR}/plane.webp`,
  drive: `${DIR}/drive.webp`,
  guests: `${DIR}/guests.webp`,
  lavender: `${DIR}/lavender.webp`,
  /** Brush dabs, as masks: each takes a colour of the couple's palette. */
  dabs: [`${DIR}/dab-1.webp`, `${DIR}/dab-2.webp`, `${DIR}/dab-3.webp`],
} as const;

/** The pencil drawings of the weekend's moments. */
export const CARTON_MOMENTS = {
  petanque: `${DIR}/m-petanque.webp`,
  arrival: `${DIR}/m-arrival.webp`,
  arch: `${DIR}/m-arch.webp`,
  toast: `${DIR}/m-toast.webp`,
  table: `${DIR}/m-table.webp`,
  cake: `${DIR}/m-cake.webp`,
  party: `${DIR}/m-party.webp`,
  volley: `${DIR}/m-volley.webp`,
} as const;
