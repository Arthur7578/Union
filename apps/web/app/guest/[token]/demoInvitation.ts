import type { GuestPageContent, GuestPageTemplate } from "@union/shared";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { P } from "@/lib/theme";
import type { DBInvitation } from "./page";
import { shuttleBeforeReply } from "./previewInvitation";

/** The demo couple marries on a third Saturday of September, always ahead:
 *  this year's while it is two months away or more, else next year's. */
export function demoDay(today: Date): string {
  const saturday = (year: number) => {
    const first = new Date(Date.UTC(year, 8, 1)).getUTCDay();
    return new Date(Date.UTC(year, 8, 1 + ((6 - first + 7) % 7) + 14));
  };
  const soon = new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000);
  const day = saturday(today.getUTCFullYear());
  return (day >= soon ? day : saturday(today.getUTCFullYear() + 1)).toISOString().slice(0, 10);
}

/** Provence is drawn for one wedding, whose date is painted under its dial:
 *  its demo keeps that weekend while it is ahead, so the countdown agrees. */
const PROVENCE_DEMO = { first: "2027-06-11", day: "2027-06-12", last: "2027-06-13", ceremony: "17:00", dinner: "18:00" };
function demoDates(look: GuestPageTemplate, today: Date) {
  if (look === "provence" && today.toISOString().slice(0, 10) <= PROVENCE_DEMO.day) return PROVENCE_DEMO;
  const day = demoDay(today);
  return { first: day, day, last: day, ceremony: "16:30", dinner: "17:30" };
}

/** What the demo couple wrote for their guests: every field of the page, so
 *  each look shows all it can (demoInvitation.test.ts checks). Real weddings
 *  read theirs from get_guest_page. */
const demoGuestPage = ({ day, ceremony, dinner }: ReturnType<typeof demoDates>): GuestPageContent => ({
  page: {
    welcome: {
      en: "We met at a table too small for everyone, and we've been gathering the people we love ever since.\n\nSo we chose Aix, a country house among the olive trees and a whole afternoon to do it properly. We can't wait to see you there.",
      fr: "On s'est rencontrés autour d'une table trop petite pour tout le monde, et depuis on réunit les gens qu'on aime dès qu'on peut.\n\nAlors on a choisi Aix, une bastide au milieu des oliviers et tout un après-midi pour le faire bien. On a hâte de t'y voir.",
    },
    travel_train: { en: "Aix-en-Provence TGV station, then about 20 min by car.", fr: "Gare d'Aix-en-Provence TGV, puis environ 20 min en voiture." },
    travel_plane: { en: "Marseille Provence (MRS), about 30 min away.", fr: "Aéroport Marseille Provence (MRS), à environ 30 min." },
    travel_car: { en: "Free parking on site.", fr: "Parking gratuit sur place." },
    shuttle: {
      en: "A shuttle leaves the centre of Aix at 3.15 pm, and brings everyone back from 11 pm.",
      fr: "Une navette part du centre d'Aix à 15h15, et ramène tout le monde dès 23h.",
    },
    dress_code: { en: "Garden elegant", fr: "Chic champêtre" },
    dress_text: { en: "The ceremony is on the grass: flat shoes are your friends.", fr: "La cérémonie est sur l'herbe : préfère les chaussures plates." },
    dress_note: { en: "White, we leave to Margot.", fr: "Le blanc, on le laisse à Margot." },
    palette: [
      { color: P.sage, name: { en: "Sage", fr: "Sauge" } },
      { color: P.olive, name: { en: "Olive", fr: "Olive" } },
      { color: P.dustyBlue, name: { en: "Dusty blue", fr: "Bleu poudré" } },
      { color: P.lavenderGrey, name: { en: "Lavender grey", fr: "Gris lavande" } },
      { color: P.lavender, name: { en: "Lilac", fr: "Lilas" } },
      { color: P.ivory, name: { en: "Ivory", fr: "Ivoire" } },
    ],
    // What the medallion template shows (the classic page does not use them).
    venue_intro: { en: "A country house near Aix, a whole afternoon among the olive trees.", fr: "Une bastide aux portes d'Aix, tout un après-midi au milieu des oliviers." },
    venue_facts: [
      { title: { en: "In the olive grove", fr: "Dans l'oliveraie" }, text: { en: "The ceremony under the olive trees", fr: "La cérémonie sous les oliviers" } },
      { title: { en: "Under cover", fr: "À l'abri" }, text: { en: "A hall big enough to dance in, rain or shine", fr: "Une salle assez grande pour danser, qu'il pleuve ou non" } },
    ],
    dress_looks: [
      { title: { en: "For her", fr: "Pour elles" }, text: { en: "A light dress, flat sandals, a shawl for the evening.", fr: "Une robe légère, des sandales plates, un châle pour le soir." } },
      { title: { en: "For him", fr: "Pour eux" }, text: { en: "Linen or cotton, no tie needed.", fr: "Lin ou coton, pas besoin de cravate." } },
    ],
    dress_more: {
      en: "Evenings cool down when the mistral blows: bring a jacket. Hats are welcome in the olive grove.",
      fr: "Les soirées fraîchissent quand le mistral se lève : prévois une veste. Les chapeaux sont bienvenus dans l'oliveraie.",
    },
    stays_intro: {
      en: "Two places we like, close to the house. Book early: September is grape harvest season.",
      fr: "Deux adresses qu'on aime, tout près de la bastide. Réserve tôt : septembre, c'est la saison des vendanges.",
    },
  },
  moments: [
    { id: "demo-m1", day, starts_at: "16:00", title: { en: "Guest arrival", fr: "Arrivée des invités" }, place: { en: "Welcome drinks", fr: "Boissons d'accueil" }, note: null, icon: "cocktail" },
    { id: "demo-m2", day, starts_at: ceremony, title: { en: "The ceremony", fr: "La cérémonie" }, place: { en: "In the meadow garden", fr: "Dans le jardin" }, note: null, icon: "rings" },
    { id: "demo-m3", day, starts_at: dinner, title: { en: "Cocktails & dinner", fr: "Cocktail & dîner" }, place: null, note: null, icon: "dinner" },
  ],
  faq: [
    { id: "demo-f1", question: { en: "Are children welcome?", fr: "Les enfants sont-ils invités ?" }, answer: { en: "Yes, gladly. You can add them when you reply.", fr: "Oui, avec joie. Tu peux les ajouter en répondant." } },
  ],
  stays: [
    { id: "demo-s1", name: "Hôtel des Platanes", price_note: null, guest_text: { en: "12 min from the venue", fr: "À 12 min du lieu" } },
    { id: "demo-s2", name: "Les Volets Tilleul", price_note: null, guest_text: { en: "15 min from the venue", fr: "À 15 min du lieu" } },
  ],
});

/**
 * The invitation behind the `demo` link, and behind the organiser's example of
 * each look: a fictional couple, no database, nothing is saved. `look` is the
 * one drawn, and `guestName` who reads it.
 */
export function demoInvitation(look: GuestPageTemplate = "classic", guestName = "Claire", today = new Date()): DBInvitation {
  const dates = demoDates(look, today);
  const guestPage = demoGuestPage(dates);
  return {
    wedding: {
      partner_one: "Margot",
      partner_two: "Arthur",
      first_day: dates.first,
      last_day: dates.last,
      venue_name: "Bastide de Valombrelle",
      address_visibility: "full",
      address: {
        line: "12 chemin des Oliviers",
        postal_code: "13100",
        city: "Aix-en-Provence",
        area: null,
        country: "France",
      },
      // The demo couple runs with "maybe" on, so the third reply button is
      // part of what the demo actually demonstrates.
      allow_rsvp_maybe: true,
      // The demo shows every part, the carpool board and its sample posts included.
      guest_modules: { travel: true },
    },
    guest: {
      id: "demo-guest-id",
      first_name: guestName,
      last_name: "Martin",
      age_years: 30,
      rsvp_status: "pending",
      dietary_notes: "",
      message: "",
      locale: null,
    },
    companions: [
      {
        id: "demo-companion-1",
        first_name: "Laurent",
        last_name: "Martin",
        age_years: 28,
        relationship: "partner_of",
        rsvp_status: "pending",
        dietary_notes: "",
      }
    ],
    permissions: {
      can_add_partner: false,
      can_add_kids: false,
      kids_remaining: 0,
    },
    self_merge_candidates: [],
    // The questions a new wedding starts with, so the demo RSVP asks them.
    rsvp_form: {
      id: "demo-rsvp-form",
      title: null,
      subtitle: null,
      label_attending: null,
      label_maybe: null,
      label_declined: null,
      published: true,
      opens_at: null,
      closes_at: null,
      questions: defaultPrimaryRsvpQuestions(),
      answers: null,
      companion_answers: null,
    },
    guest_page: { ...guestPage, page: { ...guestPage.page!, shuttle: shuttleBeforeReply(look, guestPage.page!.shuttle) } },
  };
}
