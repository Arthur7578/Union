import { getSupabase } from "@/lib/supabase";
import { detectLocale, readLocaleCookie, resolveLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n";
import { resolveGuestLocale } from "@/lib/i18n/guestLocale";
import { LocaleProvider } from "@/lib/i18n/client";
import Link from "next/link";
import { guestLinkPath, isGuestPageTemplate } from "@union/shared";
import type {
  FormAnswers,
  FormGuestCopy,
  GuestPageContent,
  Invitation,
  LocalizedText,
  RsvpQuestion,
} from "@union/shared";
import { demoInvitation } from "./demoInvitation";
import { GuestEntry } from "./GuestEntry";
import { loadInvitation } from "./loadInvitation";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { G, T, alpha } from "@/lib/theme";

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
    /** The couple's order of the answers; null or absent: Union's own. */
    answer_order?: string[] | null;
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
    invitation = demoInvitation(isGuestPageTemplate(template) ? template : undefined);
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
