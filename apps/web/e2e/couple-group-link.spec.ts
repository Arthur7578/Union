import { expect, test } from "@playwright/test";
import { joinCodeOf, seedWedding, signInAsOwner } from "./support/seed";

/**
 * Guests › Invitation › Group link: one link for a whole group, how to share
 * it, and how guests prove who they are. Named couple-* so it runs on a
 * phone and on desktop.
 */

test("the group link shows the wedding's link, copies it and shares it on WhatsApp", async ({ page, context }) => {
  const seeded = await seedWedding({ household: [] });
  const code = await joinCodeOf(seeded);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signInAsOwner(page, seeded);
  await page.goto("/guests/invitation");
  await page.getByRole("link", { name: /^Group link/ }).click();
  await expect(page).toHaveURL(/\/guests\/group-link$/);

  await expect(page.getByText(new RegExp(`/join/${code}$`))).toBeVisible();
  // The couple knows who can read the page through it.
  await expect(page.getByText(/Anyone with the link can read the page; only guests already on your list can reply/)).toBeVisible();
  const share = page.getByRole("link", { name: "Share on WhatsApp" });
  await expect(share).toHaveAttribute("href", new RegExp(`^https://wa\\.me/\\?text=.*${encodeURIComponent(`/join/${code}`)}`));

  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/join/${code}$`));
});

test("the couple switches the group link between name + email code and name only", async ({ page }) => {
  const seeded = await seedWedding({ household: [] });
  await signInAsOwner(page, seeded);
  await page.goto("/guests/group-link");

  const secure = page.getByRole("radio", { name: /Name \+ email code/ });
  const light = page.getByRole("radio", { name: /Name only/ });
  // Secure by default.
  await expect(secure).toBeChecked();

  await light.click();
  await expect(light).toBeChecked();
  await expect
    .poll(async () => (await seeded.owner.from("weddings").select("guest_join_auth_mode").eq("id", seeded.weddingId).single()).data?.guest_join_auth_mode)
    .toBe("light");

  await secure.click();
  await expect(secure).toBeChecked();
  await expect
    .poll(async () => (await seeded.owner.from("weddings").select("guest_join_auth_mode").eq("id", seeded.weddingId).single()).data?.guest_join_auth_mode)
    .toBe("secure");
});
