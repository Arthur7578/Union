import type { Page } from "@playwright/test";
import { RpcError, type FakeSupabase } from "./support/fakeSupabase";
import { expect, test } from "./support/organiser";

// Your AI assistant: allowing one, and managing those allowed. What an
// assistant can then do: couple-assistant-saved.spec.ts (real database).

const BACK = "https://assistant.example/callback";
const connected = (assistant: string, organiser = "Maya", is_me = true) => ({ assistant, organiser, is_me, client_id: is_me ? `id-${assistant}` : null, granted_at: new Date().toISOString() });

/** An assistant asks for access; `answers` collects what the organiser says. */
function asks(supabase: FakeSupabase) {
  const answers: unknown[] = [];
  supabase.authHandlers["GET /oauth/authorizations/req-1"] = () => ({
    authorization_id: "req-1", redirect_uri: BACK, scope: "email",
    client: { id: "c", name: "Claude", uri: "", logo_uri: "" }, user: { id: "user-organiser", email: "maya@example.com" },
  });
  supabase.authHandlers["POST /oauth/authorizations/req-1/consent"] = (body) => {
    answers.push(body.action);
    return { redirect_url: `${BACK}?${body.action === "approve" ? "code=1" : "error=access_denied"}` };
  };
  return answers;
}
const stopAtAssistant = (page: Page) => page.route("https://assistant.example/**", (route) => route.fulfill({ body: "back" }));

test("allowing says who asks, what it gets and where it goes, then goes back", async ({ page, supabase }) => {
  const answers = asks(supabase);
  await stopAtAssistant(page);
  await page.goto("/oauth/consent?authorization_id=req-1");
  await expect(page.getByRole("heading", { name: "Allow Claude to help with your wedding?" })).toBeVisible();
  await expect(page.getByText("It will act for you, maya@example.com.")).toBeVisible();
  await expect(page.getByText("Maya & Daniel")).toBeVisible();
  await expect(page.getByText(/You will go back to assistant\.example/)).toBeVisible();
  await expect(page.getByText(/contact details, diets and messages included/)).toBeVisible();
  await expect(page.getByText(/It cannot delete what you typed in Union/)).toBeVisible();
  await expect(page.getByText(/Remove what you added through it/)).toBeVisible();
  await expect(page.getByText(/show you a recap and wait for your yes/)).toBeVisible();
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await expect(page).toHaveURL(`${BACK}?code=1`);
  expect(answers).toEqual(["approve"]);
});

test("the language can be changed on the way, without losing the request", async ({ page, supabase }) => {
  const answers = asks(supabase);
  await stopAtAssistant(page);
  await page.goto("/oauth/consent?authorization_id=req-1");
  const language = page.getByRole("group", { name: "Language" });
  await expect(language.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");
  await language.getByRole("button", { name: "Français" }).click();
  await expect(page.getByRole("heading", { name: "Autoriser Claude à vous aider pour votre mariage ?" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Autoriser", exact: true }).click();
  await expect(page).toHaveURL(`${BACK}?code=1`);
  expect(answers).toEqual(["approve"]);
});

test("refusing goes back too, and a failed answer can be given again", async ({ page, supabase }) => {
  const answers = asks(supabase);
  await stopAtAssistant(page);
  const works = supabase.authHandlers["POST /oauth/authorizations/req-1/consent"];
  supabase.authHandlers["POST /oauth/authorizations/req-1/consent"] = () => {
    throw new RpcError(400, "validation_failed", "no");
  };
  await page.goto("/oauth/consent?authorization_id=req-1");
  await page.getByRole("button", { name: "Refuse" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "That didn't work" })).toBeVisible();
  supabase.authHandlers["POST /oauth/authorizations/req-1/consent"] = works;
  await page.getByRole("button", { name: "Refuse" }).click();
  await expect(page).toHaveURL(`${BACK}?error=access_denied`);
  expect(answers).toEqual(["deny"]);
});

test("one allowed before goes straight back; a stale or unsafe request goes nowhere", async ({ page, supabase }) => {
  await stopAtAssistant(page);
  supabase.authHandlers["GET /oauth/authorizations/known"] = () => ({ redirect_url: `${BACK}?code=2` });
  supabase.authHandlers["GET /oauth/authorizations/unsafe"] = () => ({ redirect_url: "javascript:alert(1)" });
  supabase.authHandlers["GET /oauth/authorizations/old"] = () => {
    throw new RpcError(404, "oauth_authorization_not_found", "gone");
  };
  await page.goto("/oauth/consent?authorization_id=known");
  await expect(page).toHaveURL(`${BACK}?code=2`);
  for (const query of ["?authorization_id=old", "?authorization_id=unsafe", ""]) {
    await page.goto(`/oauth/consent${query}`);
    await expect(page.getByRole("heading", { name: "This request is no longer valid" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Allow", exact: true })).toHaveCount(0);
  }
});

test("signing in leads back to the request, and no other site can frame it", async ({ page, supabase }) => {
  asks(supabase);
  // Already signed in: the form offers to go on.
  await page.goto("/sign-in?authorization_id=req-1");
  await page.getByRole("button", { name: /Continue/ }).first().click();
  await expect(page).toHaveURL(/\/oauth\/consent\?authorization_id=req-1$/);
  const response = await page.request.get("/oauth/consent");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("You leads to the address to copy, and connected assistants can be disconnected", async ({ page, supabase, context, browserName, baseURL }) => {
  let list = [connected("Claude"), connected("Le Chat"), connected("Claude", "Daniel", false), connected("Claude", "Kim", false)];
  let broken = true;
  supabase.rpcHandlers.wedding_assistants = () => list;
  supabase.authHandlers["DELETE /user/oauth/grants"] = (_, url) => {
    if (broken) throw new RpcError(400, "validation_failed", "no");
    list = list.filter((c) => c.client_id !== url.searchParams.get("client_id"));
  };
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/account");
  await page.getByRole("link", { name: /Your AI assistant/ }).click();
  // The address is in the first step, before the one that says where to paste it.
  const steps = page.getByRole("region", { name: "Connect your assistant to Union" }).getByRole("listitem");
  await expect(steps).toHaveCount(4);
  await expect(steps.nth(0).getByRole("heading", { name: "Copy Union's address" })).toBeVisible();
  await expect(steps.nth(0).getByRole("textbox", { name: "Union's address" })).toHaveValue(`${baseURL}/api/mcp`);
  await expect(steps.nth(1).getByRole("link")).toHaveText(["Claude", "ChatGPT", "Mistral"]);
  await expect(steps.nth(2)).toContainText("Allow access");
  await expect(steps.nth(3)).toContainText("which tasks are late?");
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}/api/mcp`);

  // Three Claudes, each with the name of who connected it; only one's own can go.
  const rows = page.getByRole("list", { name: "Connected assistants" }).getByRole("listitem");
  await expect(rows).toHaveText([/^Claude · Maya \(you\)/, /^Le Chat · Maya \(you\)/, /^Claude · Daniel/, /^Claude · Kim/]);
  await expect(page.getByRole("button", { name: /^Disconnect/ })).toHaveCount(2);
  await expect(page.getByText(/Each organiser disconnects their own/)).toBeVisible();

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Disconnect Claude" }).click();
  await expect(page.getByText("Couldn't disconnect it. Try again.")).toBeVisible();
  broken = false;
  await page.getByRole("button", { name: "Disconnect Claude" }).click();
  await expect(page.getByRole("button", { name: "Disconnect Claude" })).toHaveCount(0);
  await expect(page.getByText("Couldn't disconnect it. Try again.")).toHaveCount(0);
  await page.getByRole("button", { name: "Disconnect Le Chat" }).click();
  await expect(rows).toHaveText([/^Claude · Daniel/, /^Claude · Kim/]);
  expect(list).toHaveLength(2);
});

test("a list that does not load, or a copy the browser refuses, is said", async ({ page, supabase }) => {
  let down = true;
  supabase.rpcHandlers.wedding_assistants = () => {
    if (down) throw new RpcError(400, "feature_disabled", "off");
    return [];
  };
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) } }));
  await page.goto("/account/assistants");
  await expect(page.getByText("Couldn't load your connected assistants.")).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No assistant is connected.")).toBeVisible();
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Couldn't copy: select the address instead.")).toBeVisible();
});

test("the privacy page says a connected assistant sees the guests", async ({ page }) => {
  await page.goto("/account/privacy");
  await expect(page.getByText(/any AI assistant one of you connects/)).toBeVisible();
});

test("in French, both pages fit a 320 px screen", async ({ page, supabase, context, baseURL }) => {
  asks(supabase);
  supabase.rpcHandlers.wedding_assistants = () => [connected("Un assistant au nom vraiment très long", "un-co-organisateur-sans-nom@example.com", false), connected("Claude")];
  await context.addCookies([{ name: "union.locale", value: "fr", url: baseURL! }]);
  await page.setViewportSize({ width: 320, height: 720 });
  for (const [path, title] of [["/account/assistants", "Votre assistant IA"], ["/oauth/consent?authorization_id=req-1", "Autoriser Claude à vous aider pour votre mariage ?"]]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});
