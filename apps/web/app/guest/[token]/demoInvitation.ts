import type { GuestPageContent } from "@union/shared";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { P } from "@/lib/theme";
import type { DBInvitation } from "./page";

/** What the demo couple wrote for their guests, so the demo shows every part
 *  of the wedding page. Real weddings read theirs from get_guest_page. */
const DEMO_GUEST_PAGE: GuestPageContent = {
  page: {
    welcome: {
      en: "We met at a table too small for everyone, and we've been gathering the people we love ever since.\n\nSo we chose the Gorge, an orchard barn and a whole afternoon to do it properly. We can't wait to see you there.",
      fr: "On s'est rencontrés autour d'une table trop petite pour tout le monde, et depuis on réunit les gens qu'on aime dès qu'on peut.\n\nAlors on a choisi la Gorge, une grange au milieu des vergers et tout un après-midi pour le faire bien. On a hâte de t'y voir.",
    },
    travel_train: { en: "Hood River has no station: Portland Union Station, then 1 h by car.", fr: "Pas de gare à Hood River : Portland Union Station, puis 1 h en voiture." },
    travel_plane: { en: "Portland International (PDX), about 1 h away.", fr: "Aéroport de Portland (PDX), à environ 1 h." },
    travel_car: { en: "Free parking on site.", fr: "Parking gratuit sur place." },
    shuttle: null,
    dress_code: { en: "Garden elegant", fr: "Chic champêtre" },
    dress_text: { en: "The ceremony is on the grass: flat shoes are your friends.", fr: "La cérémonie est sur l'herbe : préfère les chaussures plates." },
    dress_note: { en: "White, we leave to Maya.", fr: "Le blanc, on le laisse à Maya." },
    palette: [
      { color: P.sage, name: { en: "Sage", fr: "Sauge" } },
      { color: P.olive, name: { en: "Olive", fr: "Olive" } },
      { color: P.dustyBlue, name: { en: "Dusty blue", fr: "Bleu poudré" } },
      { color: P.lavenderGrey, name: { en: "Lavender grey", fr: "Gris lavande" } },
      { color: P.lavender, name: { en: "Lilac", fr: "Lilas" } },
      { color: P.ivory, name: { en: "Ivory", fr: "Ivoire" } },
    ],
    // What the medallion template shows (the classic page does not use them).
    venue_intro: { en: "An orchard barn above the Columbia, a whole afternoon among the apple trees.", fr: "Une grange au milieu des vergers, au-dessus de la Columbia, tout un après-midi sous les pommiers." },
    venue_facts: [
      { title: { en: "In the orchard", fr: "Dans le verger" }, text: { en: "The ceremony under the apple trees", fr: "La cérémonie sous les pommiers" } },
      { title: { en: "Under cover", fr: "À l'abri" }, text: { en: "A barn big enough to dance in, rain or shine", fr: "Une grange assez grande pour danser, qu'il pleuve ou non" } },
    ],
    dress_looks: [
      { title: { en: "For her", fr: "Pour elles" }, text: { en: "A light dress, flat sandals, a shawl for the evening.", fr: "Une robe légère, des sandales plates, un châle pour le soir." } },
      { title: { en: "For him", fr: "Pour eux" }, text: { en: "Linen or cotton, no tie needed.", fr: "Lin ou coton, pas besoin de cravate." } },
    ],
  },
  moments: [
    { id: "demo-m1", day: "2026-09-20", starts_at: "16:00", title: { en: "Guest arrival", fr: "Arrivée des invités" }, place: { en: "Welcome drinks", fr: "Boissons d'accueil" }, note: null, icon: "cocktail" },
    { id: "demo-m2", day: "2026-09-20", starts_at: "16:30", title: { en: "The ceremony", fr: "La cérémonie" }, place: { en: "In the meadow garden", fr: "Dans le jardin" }, note: null, icon: "rings" },
    { id: "demo-m3", day: "2026-09-20", starts_at: "17:30", title: { en: "Cocktails & dinner", fr: "Cocktail & dîner" }, place: null, note: null, icon: "dinner" },
  ],
  faq: [
    { id: "demo-f1", question: { en: "Are children welcome?", fr: "Les enfants sont-ils invités ?" }, answer: { en: "Yes, gladly. You can add them when you reply.", fr: "Oui, avec joie. Tu peux les ajouter en répondant." } },
  ],
  stays: [
    { id: "demo-s1", name: "Hood River Hotel", price_note: "12 min from the venue" },
    { id: "demo-s2", name: "Columbia Gorge Hotel & Spa", price_note: "15 min from the venue" },
  ],
};

/** The invitation behind the `demo` link: no database, nothing is saved. */
export function demoInvitation(): DBInvitation {
  return {
    wedding: {
      partner_one: "Maya",
      partner_two: "Daniel",
      // The demo programme's one day.
      first_day: "2026-09-20",
      last_day: "2026-09-20",
      venue_name: "Wildflower Barn",
      address_visibility: "full",
      address: {
        line: "123 Orchard Rd",
        postal_code: "97031",
        city: "Hood River",
        area: null,
        country: "United States",
      },
      // The demo couple runs with "maybe" on, so the third reply button is
      // part of what the demo actually demonstrates.
      allow_rsvp_maybe: true,
      // The demo shows every part, the carpool board and its sample posts included.
      guest_modules: { travel: true },
    },
    guest: {
      id: "demo-guest-id",
      first_name: "Arthur",
      last_name: "Pendragon",
      age_years: 30,
      rsvp_status: "pending",
      dietary_notes: "",
      message: "",
      locale: null,
    },
    companions: [
      {
        id: "demo-companion-1",
        first_name: "Guinevere",
        last_name: "Pendragon",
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
    guest_page: DEMO_GUEST_PAGE,
  };
}
