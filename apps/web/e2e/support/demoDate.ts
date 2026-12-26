import { demoDay } from "../../app/guest/[token]/demoInvitation";

/** The demo couple's wedding day, which moves on with the years, as an
 *  English reader sees it. */
const day = demoDay(new Date());
const [y, m, d] = day.split("-");
export const demoDate = {
  figures: `${d}.${m}.${y.slice(2)}`,
  long: new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }),
};
