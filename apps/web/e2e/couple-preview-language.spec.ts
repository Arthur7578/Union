import type { Page } from "@playwright/test";
import { expect, test } from "./support/organiser";

/**
 * What the couple previews of their invitation is in the language they use
 * Union in, whatever language the wedding is recorded with
 * (`weddings.default_locale`, "en" unless someone changed it). On a phone and
 * on a desktop, against the fake Supabase.
 */

type Supa = { tables: Record<string, Array<Record<string, unknown>>>; rpcHandlers: Record<string, () => unknown> };

const use = (page: Page, locale: "en" | "fr") =>
  page.context().addCookies([{ name: "union.locale", value: locale, domain: "127.0.0.1", path: "/" }]);

/** What the server answers for the guest link the preview reads through. */
function answerGuestLink(supabase: Supa) {
  const wedding = supabase.tables.weddings[0];
  Object.assign(supabase.rpcHandlers, {
    get_invitation: () => ({
      wedding: {
        partner_one: "Maya",
        partner_two: "Daniel",
        first_day: "2027-06-19",
        last_day: "2027-06-19",
        venue_name: null,
        address_visibility: "hidden",
        address: null,
        allow_rsvp_maybe: false,
        guest_modules: {},
        default_locale: wedding.default_locale,
      },
      // This guest reads the other language: the preview is not about them.
      guest: { id: "g-ana", first_name: "Ana", last_name: "Costa", age_years: 30, rsvp_status: "pending", dietary_notes: "", message: "", locale: wedding.default_locale },
      companions: [],
      permissions: { can_add_partner: false, can_add_kids: false, kids_remaining: 0 },
      self_merge_candidates: [],
      rsvp_form: null,
      custom_forms: [],
    }),
    get_invitation_rsvp_forms: () => ({ primary: null, reconfirmation: null }),
    get_guest_email_status: () => ({ email_missing: true }),
    get_guest_page: () => ({ page: null, moments: [], faq: [], stays: [] }),
  });
}

const wording = {
  fr: { front: "ont la joie de t'inviter", bar: "Aperçu", classic: "Avec toute notre affection,", medallion: "ont le plaisir de", carton: "ont le plaisir de" },
  en: { front: "are delighted to invite you", bar: "Preview", classic: "With all our love,", medallion: "are delighted to invite you", carton: "are delighted to invite you" },
};

for (const [app, recorded] of [["fr", "en"], ["en", "fr"]] as const) {
  test(`Union in ${app}, wedding recorded in ${recorded}: the card editor opens in ${app}`, async ({ page, supabase }) => {
    supabase.tables.weddings[0].default_locale = recorded;
    await use(page, app);
    await page.goto("/guests/faire-part");
    await expect(page.locator(".fp-preview .recto")).toContainText(wording[app].front);
  });

  for (const template of ["classic", "medallion", "carton"] as const) {
    test(`Union in ${app}, wedding recorded in ${recorded}: trying the ${template} look as a guest is in ${app}`, async ({ page, supabase }) => {
      supabase.tables.weddings[0].default_locale = recorded;
      answerGuestLink(supabase as unknown as Supa);
      await use(page, app);
      await page.goto(`/guest/preview?template=${template}`);
      await expect(page.getByRole("region", { name: wording[app].bar, exact: true })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", app);
      await expect(page.getByText(wording[app][template]).first()).toBeVisible();
    });
  }
}
