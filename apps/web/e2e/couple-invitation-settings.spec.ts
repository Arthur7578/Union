import { expect, test } from "./support/organiser";
import type { FakeSupabase } from "./support/fakeSupabase";

// Step-2 leftovers of docs/product/organiser-ia.md: what guests see of the
// venue and the language they read moved from You › Your wedding to Guests ›
// Invitation (/guests/guest-view); the plus-one and children defaults folded
// into the RSVP form editor, with /guests/permissions forwarding there.
// A couple-* spec: runs on a phone and on desktop.

const weddingRow = (supabase: FakeSupabase) => supabase.tables.weddings[0];

const fullAddress = {
  venue_name: "Wildflower Barn",
  address_line: "12 Orchard Rd",
  address_postal_code: "97031",
  address_city: "Hood River",
  address_area: "Oregon",
  address_country: "United States",
};

function rsvpForm(supabase: FakeSupabase) {
  supabase.tables.forms.push({
    id: "form-rsvp",
    wedding_id: "wedding-1",
    kind: "rsvp",
    purpose: "primary",
    title: "RSVP",
    published: true,
    per_person: false,
    opens_at: null,
    closes_at: null,
    questions: [],
    rsvp_copy: {},
    rsvp_fields: {},
    guest_copy: {},
    sort_order: 0,
    created_at: "2026-01-01T00:00:00Z",
  });
}

test("Invitation offers 'Venue & language' and no longer a separate plus-ones page", async ({ page }) => {
  await page.goto("/guests/invitation");
  await expect(page.getByRole("link", { name: /Plus-ones & kids/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Venue & language/ }).click();
  await expect(page).toHaveURL(/\/guests\/guest-view$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Venue & language");
});

test("saves what guests see of the venue and the language they read", async ({ page, supabase }) => {
  Object.assign(weddingRow(supabase), fullAddress, { address_visibility: "hidden", default_locale: "en" });
  await page.goto("/guests/guest-view");

  await expect(page.getByRole("radio", { name: "Nothing — venue location not shared yet" })).toBeChecked();
  await expect(page.getByText(/Wildflower Barn, 12 Orchard Rd, 97031 Hood River, Oregon, United States/)).toBeVisible();
  await page.getByRole("radio", { name: "City + zip / postal code" }).check();
  await page.getByRole("radio", { name: "Français" }).check();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("status")).toHaveText("Saved.");
  expect(weddingRow(supabase)).toMatchObject({ address_visibility: "partial", default_locale: "fr" });
});

test("can name the venue and its town while keeping the street private", async ({ page, supabase }) => {
  Object.assign(weddingRow(supabase), fullAddress, { address_visibility: "partial", address_line: null });
  await page.goto("/guests/guest-view");
  await page.getByRole("radio", { name: "Venue name + city and zip / postal code" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved.");
  expect(weddingRow(supabase).address_visibility).toBe("venue");

  await page.goto("/account/wedding");
  await expect(page.getByText(/Guests see: Venue name \+ city and zip \/ postal code\./)).toBeVisible();
});

test("won't share more of the venue than the address holds, and points to Your wedding", async ({ page, supabase }) => {
  // The fixture's address is the venue name alone.
  Object.assign(weddingRow(supabase), { address_visibility: "hidden" });
  await page.goto("/guests/guest-view");
  await expect(page.getByText(/The address, from Your wedding: Wildflower Barn$/)).toBeVisible();

  await page.getByRole("radio", { name: "Venue name + full address" }).check();
  await page.getByRole("button", { name: "Save" }).click();

  const alert = page.locator("main").getByRole("alert");
  await expect(alert).toContainText("Enter the venue name, street address, city, and zip / postal code");
  expect(weddingRow(supabase).address_visibility).toBe("hidden");
  await alert.getByRole("link", { name: "Complete the address in Your wedding" }).click();
  await expect(page).toHaveURL(/\/account\/wedding$/);
});

test("Your wedding keeps the address, says what guests see, and links to where it's set", async ({ page, supabase }) => {
  Object.assign(weddingRow(supabase), fullAddress, { address_visibility: "partial", default_locale: "fr" });
  await page.goto("/account/wedding");

  await expect(page.getByLabel("What guests see")).toHaveCount(0);
  await expect(page.getByLabel("Language your guests read")).toHaveCount(0);
  await expect(page.getByText("Guests see: City + zip / postal code. They read: Français.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Change in Guests › Invitation" })).toHaveAttribute("href", "/guests/guest-view");

  // Emptying the city would leave guests a broken address: refused.
  await page.getByLabel("City").fill("");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Guests are set to see more of the address than this leaves.");
  expect(weddingRow(supabase).address_city).toBe("Hood River");
  // Saving the rest leaves the guest-side settings alone.
  await page.getByLabel("City").fill("Hood River");
  await page.getByLabel("Style & vibe").fill("Orchard");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => weddingRow(supabase).style_vibe).toBe("Orchard");
  expect(weddingRow(supabase)).toMatchObject({ address_visibility: "partial", default_locale: "fr" });
});

test("the old permissions address forwards to the RSVP form, where the children cap now lives", async ({ page, supabase }) => {
  rsvpForm(supabase);
  Object.assign(weddingRow(supabase), { allow_guests_add_children: true, max_children_per_guest: null });
  await page.goto("/guests/permissions");
  await expect(page).toHaveURL(/\/guests\/forms\/form-rsvp$/);

  const cap = page.getByRole("group", { name: "Children per guest" });
  await expect(cap.getByRole("radio", { name: /No cap/ })).toBeChecked();
  await cap.getByRole("spinbutton", { name: "Most children per guest" }).fill("2");
  await cap.getByRole("button", { name: "Save the cap" }).click();
  await expect(cap.getByRole("status")).toHaveText("Saved");
  expect(weddingRow(supabase).max_children_per_guest).toBe(2);

  // Turning children off clears the cap and hides it.
  await page.getByRole("switch", { name: "Guests may add children by default" }).click();
  await expect(cap).toHaveCount(0);
  await expect.poll(() => weddingRow(supabase).max_children_per_guest).toBeNull();
  expect(weddingRow(supabase).allow_guests_add_children).toBe(false);
});
