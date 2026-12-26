import { getSupabase } from "@/lib/supabase";
import { detectLocale, readLocaleCookie, resolveLocale } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n";
import { resolveGuestLocale } from "@/lib/i18n/guestLocale";
import { LocaleProvider } from "@/lib/i18n/client";
import { getAdminSupabase } from "@/lib/supabaseAdmin";
import { GroupInvitation } from "./GroupInvitation";
import { JoinExperience } from "./JoinExperience";
import { loadGroupPage } from "./loadGroupPage";
import { readFairePartCopy } from "@/lib/fairePart";
import { WelcomeGate } from "@/components/guest/WelcomeGate";
import { guestPlaceFields } from "@/lib/guestAddress";
import { isGuestPageTemplate, type GuestJoinAuthMode, type GuestPageTemplate, type Invitation } from "@union/shared";
import { opensOnInvitationCard } from "@/lib/guestLook";
import { G, T, alpha } from "@/lib/theme";

// Always fetch fresh — never cache a generic link's guest matching.
export const dynamic = "force-dynamic";

export interface JoinWeddingPreview {
  partner_one: string | null;
  partner_two: string | null;
  /** The programme's first and last days: the wedding's dates. */
  first_day: string | null;
  last_day: string | null;
  venue_name: string | null;
  /** The couple's own wording of the faire-part; absent until the server sends it. */
  faire_part_copy?: Invitation["wedding"]["faire_part_copy"];
  /** The look of the guest page; absent until the server sends it. */
  template?: string | null;
  guest_join_auth_mode: GuestJoinAuthMode;
  /** The language this couple writes their guest-facing content in. Used as
   *  the floor for the page's language, behind anything the visitor's own
   *  browser tells us. */
  default_locale?: string | null;
  /** Same disclosure as a guest's own invitation: what the couple chose to show. */
  address_visibility: Invitation["wedding"]["address_visibility"];
  address: Invitation["wedding"]["address"];
}

export default async function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const locale = await resolveLocale();
  const chosenLocale = await readLocaleCookie();
  const detectedLocale = await detectLocale();
  const t = getDictionary(locale);

  let preview: JoinWeddingPreview | null = null;
  let page: Awaited<ReturnType<typeof loadGroupPage>> = null;
  try {
    const supabase = getSupabase();
    const [{ data, error }, groupPage] = await Promise.all([
      supabase.rpc("get_wedding_by_join_code", { p_join_code: code }),
      loadGroupPage(supabase, code, getAdminSupabase()).catch(() => null),
    ]);
    page = groupPage;
    if (!error && data) {
      preview = data as unknown as JoinWeddingPreview;
    }
  } catch (e) {
    console.error("Failed to load wedding by join code:", e);
  }

  if (!preview) {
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
            {t.join.invalidTitle}
          </h1>
          <p
            style={{
              color: G.muted,
              fontSize: "16px",
              lineHeight: "1.6",
              marginBottom: 0,
            }}
          >
            {t.join.invalidBody}
          </p>
        </div>
      </main>
    );
  }

  // No guest record exists yet at this point, so the ranking is short: what
  // this visitor picked, then what their browser asks for, then the couple's
  // own default. Same order as the invitation portal, minus the two signals
  // that need a guest to exist.
  const { locale: joinLocale } = resolveGuestLocale({
    deviceChoice: chosenLocale,
    detected: detectedLocale,
    weddingDefault: preview.default_locale,
  });

  if (page) {
    return (
      <LocaleProvider initialLocale={joinLocale}>
        <GroupInvitation code={code} page={page} />
      </LocaleProvider>
    );
  }

  // Without the page (it failed to load, or the database does not send it
  // yet), the link still leads each guest to their own invitation, by name.
  // Only the classic look opens on the invitation card. The others have a
  // cover of their own, on the guest's page: here, straight to their name.
  const look: GuestPageTemplate = isGuestPageTemplate(preview.template) ? preview.template : "classic";
  if (!opensOnInvitationCard(look)) {
    return (
      <LocaleProvider initialLocale={joinLocale}>
        <JoinExperience code={code} preview={preview} look={look} />
      </LocaleProvider>
    );
  }

  return (
    <LocaleProvider initialLocale={joinLocale}>
      <WelcomeGate
        partnerOne={preview.partner_one}
        partnerTwo={preview.partner_two}
        firstDay={preview.first_day}
        lastDay={preview.last_day}
        place={guestPlaceFields({
          address_visibility: preview.address_visibility,
          address: preview.address,
          venue_name: preview.venue_name,
        })}
        copy={readFairePartCopy(preview.faire_part_copy)}
      >
        <JoinExperience code={code} preview={preview} toReply />
      </WelcomeGate>
    </LocaleProvider>
  );
}
