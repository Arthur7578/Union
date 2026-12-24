import { getSupabase } from "@/lib/supabase";
import { detectLocale, readLocaleCookie, resolveLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n";
import { resolveGuestLocale } from "@/lib/i18n/guestLocale";
import { LocaleProvider } from "@/lib/i18n/client";
import Link from "next/link";
import { guestLinkPath } from "@union/shared";
import type {
  FormAnswers,
  FormGuestCopy,
  GuestPageContent,
  Invitation,
  LocalizedText,
  RsvpQuestion,
} from "@union/shared";
import { defaultPrimaryRsvpQuestions } from "@/lib/rsvpQuestions";
import { GuestEntry } from "./GuestEntry";
import { loadInvitation } from "./loadInvitation";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { G, P, T, alpha } from "@/lib/theme";

// Always fetch fresh invitation data (no static caching of personal links).
export const dynamic = "force-dynamic";

export type DBInvitation = Invitation & {
  /** The couple's guest page content (get_guest_page): their word, how to
   *  get there, the weekend, the dress code, their questions and their stays.
   *  Absent when it couldn't be loaded; the hub then shows what it has. */
  guest_page?: GuestPageContent;
  /** The email the couple has for this guest (get_guest_email_status), for
   *  the RSVP to show back: masked, and whether the guest gave it. Absent
   *  when there is none, or on a server older than the field. */
  guest_email?: { hint: string | null; given_by_guest: boolean };
  /** Guest-facing wording overrides for the primary RSVP block, as locale
   *  maps. Null means "use the system default" for the guest's language,
   *  never a blank/empty label; a map missing the guest's locale falls back
   *  through the others before reaching that default. */
  rsvp_form?: {
    id: string;
    title: LocalizedText | null;
    subtitle: LocalizedText | null;
    label_attending: LocalizedText | null;
    /** Only read when the wedding has `allow_rsvp_maybe` on — the wording for
     *  a button that isn't being shown is kept, not applied. */
    label_maybe: LocalizedText | null;
    label_declined: LocalizedText | null;
    published: boolean;
    opens_at: string | null;
    closes_at: string | null;
    questions: RsvpQuestion[];
    answers: FormAnswers | null;
    companion_answers: Record<string, FormAnswers> | null;
  } | null;
  /** The optional late "still coming?" touchpoint. Only shown when
   *  published and within its opens_at/closes_at window. */
  rsvp_reconfirmation?: {
    id: string;
    title: LocalizedText | null;
    subtitle: LocalizedText | null;
    published: boolean;
    opens_at: string | null;
    closes_at: string | null;
    questions: RsvpQuestion[];
    answers: FormAnswers | null;
    companion_answers: Record<string, FormAnswers> | null;
  } | null;
  /** Published 'custom' forms for this wedding, with the guest's own answers
   *  (if they've already submitted). Empty until the couple publishes one.
   *  `title` is the organiser's own name for the form — `guest_copy.title` is
   *  the localized heading guests read, and falls back to it. */
  custom_forms?: Array<{
    id: string;
    title: string;
    guest_copy: FormGuestCopy | null;
    questions: RsvpQuestion[];
    published: boolean;
    opens_at: string | null;
    closes_at: string | null;
    /** True when the couple asks this form once per person — the guest
     *  answers for themselves and for each relative they're bringing, the
     *  way the RSVP block already works. False means one answer for the
     *  whole invitation, which is how every form behaved before this. */
    per_person?: boolean;
    answers: FormAnswers | null;
    /** Answers already on record for this guest's own relatives, keyed by
     *  their guest id. Only ever their own household. */
    companion_answers?: Record<string, FormAnswers> | null;
  }>;
};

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

export default async function GuestExperiencePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<{ template?: string | string[]; paper?: string | string[] }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const asked = query?.template;
  const template = typeof asked === "string" ? asked : null;
  // A paper on trial (?paper=cotton, ?paper=cards), shown on this visit only.
  const paper = typeof query?.paper === "string" ? query.paper : null;
  const locale = await resolveLocale();
  const chosenLocale = await readLocaleCookie();
  const detectedLocale = await detectLocale();
  const t = getDictionary(locale);

  let invitation: DBInvitation | null = null;
  let isDemo = false;
  let emailMissing = false;

  if (token === "demo") {
    isDemo = true;
    invitation = {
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
  } else {
    // Attempt to load from Supabase for all other tokens
    try {
      const loaded = await loadInvitation(getSupabase(), token, getAdminSupabase());
      if (loaded) {
        invitation = loaded.invitation;
        emailMissing = loaded.emailMissing;
      }
    } catch (e) {
      console.error("Failed to load invitation from Supabase:", e);
    }
  }

  // If a real token was used but no invitation was found, display a beautifully styled error page
  if (!invitation) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: G.bg,
          fontFamily: T.sans,
          padding: "24px",
          color: G.ink,
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            background: T.white,
            padding: "40px 32px",
            borderRadius: "24px",
            boxShadow: `0 15px 45px ${alpha(G.ink, 0.05)}`,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "40px", marginBottom: "16px" }}>✉️</div>
          <h1
            style={{
              fontFamily: T.serif,
              fontSize: "32px",
              fontWeight: "600",
              marginBottom: "12px",
              color: G.ink,
            }}
          >
            {t.rsvp.invalidTitle}
          </h1>
          <p
            style={{
              color: G.muted,
              fontSize: "16px",
              lineHeight: "1.6",
              marginBottom: "32px",
            }}
          >
            {t.rsvp.invalidBody}
          </p>
          <Link
            href={guestLinkPath("demo")}
            style={{
              display: "inline-block",
              width: "100%",
              padding: "16px",
              background: T.ink,
              color: T.white,
              borderRadius: "14px",
              fontWeight: "600",
              textDecoration: "none",
              fontSize: "15px",
              transition: "opacity 0.2s",
            }}
          >
            {locale === "fr" ? "Voir la version démo" : "View demo experience"}
          </Link>
        </div>
      </main>
    );
  }

  // Which language to open the invitation in. The ranking lives in
  // resolveGuestLocale: anything the guest said themselves, then the couple's
  // override for them, then their browser, and only then the language the
  // couple writes their content in. The wedding default is the floor — a
  // French-speaking browser is a fact about this reader and outranks it.
  const { locale: initialLocale } = resolveGuestLocale({
    deviceChoice: chosenLocale,
    guestChoice: invitation.guest.chosen_locale,
    organiserOverride: invitation.guest.locale,
    detected: detectedLocale,
    weddingDefault: invitation.wedding.default_locale,
  });

  return (
    <LocaleProvider initialLocale={initialLocale}>
      <GuestEntry
        token={token}
        invitation={invitation}
        isDemo={isDemo}
        emailMissing={emailMissing}
        template={template}
        paper={paper}
      />
    </LocaleProvider>
  );
}
