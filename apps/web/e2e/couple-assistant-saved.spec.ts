import { expect, test } from "@playwright/test";
import { connect, dataApi, requestAccess, requestRawAccess } from "./support/assistant";
import { e2eEnv } from "./support/env";
import { seedWedding, signInAsOwner } from "./support/seed";

// An organiser's own assistant, end to end against the real sign-in server
// and database: asking, allowing, reading, changing, the limits, and taking
// the access back. The screens alone: couple-assistant.spec.ts.

test("an assistant is allowed, reads and changes the wedding, is held to its limits, and is disconnected", async ({ page, baseURL }) => {
  const seeded = await seedWedding({
    wedding: { sms_brevo_api_key: "secret-key" },
    programme: [{ day: "2027-06-12", startsAt: "15:00", title: { en: "Ceremony", fr: "Cérémonie" } }],
    household: [{ key: "lea", firstName: "Lea", rsvp: "attending" }, { key: "tom", firstName: "Tom" }],
  });
  const access = await requestAccess(baseURL!, "Test Assistant");

  // Signed out, the request survives the way to the sign-in form.
  await page.goto(access.consentPath);
  await expect(page).toHaveURL(/\/sign-in\?authorization_id=/);
  await signInAsOwner(page, seeded);
  await page.goto(access.consentPath);
  await expect(page.getByRole("heading", { name: "Allow Test Assistant to help with your wedding?" })).toBeVisible();
  await expect(page.getByText(seeded.ownerEmail)).toBeVisible();
  await expect(page.getByText("Maya & Daniel")).toBeVisible();
  await expect(page.getByText(/You will go back to assistant\.example/)).toBeVisible();
  const back = await access.back(page, () => page.getByRole("button", { name: "Allow", exact: true }).click());
  expect(back.searchParams.get("state")).toBe("s");
  const first = await access.tokens(back.searchParams.get("code")!);
  const { access_token: token } = await access.renew(first.refresh_token);

  const { client, ask, call } = await connect(baseURL!, token);
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual([
    "add_budget_lines", "add_guests", "add_moments", "add_offer", "add_tasks", "get_budget", "get_overview", "get_recent_changes", "get_seating", "get_stays", "get_timeline",
    "list_guests", "list_tasks", "list_weddings", "remove", "set_stay", "undo_changes", "update_budget_line", "update_guest", "update_moment", "update_offer", "update_task", "update_vendor",
  ]);

  // ---------- reading ----------
  const overview = await call("get_overview");
  expect(overview.wedding).toMatchObject({ id: seeded.weddingId, partner_one: "Maya", first_day: "2027-06-12" });
  expect(overview.guests).toMatchObject({ invited: 2, coming: 1, waiting_for_reply: 1 });
  const { guests } = await call("list_guests", { reply: "pending" });
  expect(guests).toHaveLength(1);
  expect(JSON.stringify(guests)).not.toContain(seeded.guests.tom.token);

  // ---------- changing ----------
  const tom = seeded.guests.tom.id;
  // A reply already given: the first call only gives the recap to show the organiser.
  const lea = seeded.guests.lea.id;
  expect(await ask("update_guest", { guest_id: lea, reply: "declined" })).toMatchObject({ saved: false, recap: { change_guest: expect.stringContaining("Lea"), from: { reply: "attending" }, to: { reply: "declined" } } });
  expect((await call("list_guests", { reply: "attending" })).matching).toBe(1);
  const updated = await call("update_guest", { guest_id: tom, reply: "attending", diet: "No nuts", group: "Friends" });
  expect(updated).toMatchObject({ guest: { reply: "attending", diet: "No nuts", groups: ["Friends"] }, before: { reply: "pending", diet: null, group: null } });
  const added = await call("add_guests", { guests: [{ first_name: "Zoé", last_name: "Martin", group: "friends" }, { first_name: "TOM" }] });
  expect(added.already_listed).toEqual(["TOM"]);
  expect(added.added).toEqual([{ id: expect.any(String), name: "Zoé Martin", group: "Friends" }]);

  const tasks = await call("add_tasks", { tasks: [{ title: "Call the band", due_on: "2027-01-10" }, { title: "call the band" }] });
  expect(tasks.already_open).toEqual(["call the band"]);
  expect(await call("update_task", { task_id: tasks.added[0].id, status: "done" })).toMatchObject({ task: { status: "done" }, before: { status: "todo" } });

  const lines = await call("add_budget_lines", { lines: [{ name: "Flowers", category: "Decor", planned_amount: 800 }] });
  expect(lines.summary.forecast).toEqual({ low: 800, high: 800 });
  const line = await call("update_budget_line", { line_id: lines.added[0].id, planned_amount: 950.5 });
  expect(line).toMatchObject({ summary: { forecast: { low: 950.5, high: 950.5 } }, before: { planned_amount: 800 } });

  const moments = await call("add_moments", { moments: [{ day: "2027-06-11", title: "Set up the tent", starts_at: "09:00", responsible: "Sam" }] });
  expect(moments.added[0]).toMatchObject({ guests_see_it: false, starts_at: "09:00" });
  const ceremony = (await call("get_timeline")).moments.find((m: { title: string }) => m.title === "Ceremony");
  const moved = await call("update_moment", { moment_id: ceremony.id, day_part: "afternoon", title: "The ceremony" });
  expect(moved).toMatchObject({ moment: { starts_at: null, day_part: "afternoon", title: "The ceremony", guests_see_it: true }, before: { starts_at: "15:00" } });
  expect(moved.still_to_change_in_union).toContain("fr");
  // The organisers' moment the day before does not move the wedding.
  expect((await call("get_overview")).wedding.first_day).toBe("2027-06-12");

  // ---------- an offer, stays, seating ----------
  const offer = await call("add_offer", { vendor: "Fleurs & Co", line_ids: [lines.added[0].id], price: 1200 });
  expect(offer).toMatchObject({ offer: { vendor_is_new: true, chosen: false }, lines: [{ stage: "open", offers: [{ vendor: "Fleurs & Co", total_price: 1200, signed: false }] }] });
  expect(new URL(offer.open_in_union).pathname).toBe(`/plan/budget/${lines.added[0].id}`);
  const names = (people: { name: string }[]) => people.map((p) => p.name);
  const { no_place_yet } = await call("get_stays");
  expect(names(no_place_yet.flat())).toEqual(expect.arrayContaining(["Maya", "Daniel", "Zoé Martin"]));
  expect(no_place_yet.flat()).toContainEqual({ id: "couple-1", name: "Maya" });
  expect(names((await call("get_seating")).no_chair_yet)).toEqual(expect.arrayContaining(["Maya", "Daniel"]));

  // ---------- correcting the offer and its vendor, then taking it back ----------
  const offer_id = offer.lines[0].offers[0].id;
  expect(await ask("update_offer", { offer_id, price_excl_tax: 1100, tax_rate: 20, note: "By email" })).toMatchObject({ offer: { total_price: 1320, tax_rate: 20 }, before: { price: 1200, note: null } });
  const [florist] = (await call("get_budget", { search: "fleurs", sections: ["vendors"] })).vendors;
  expect(await ask("update_vendor", { vendor_id: florist.id, place: "Aix-en-Provence" })).toMatchObject({ vendor: { place: "Aix-en-Provence" }, before: { place: null } });
  const recent = (await call("get_recent_changes")).changes;
  expect(recent.slice(0, 2).map((c: { kind: string }) => c.kind)).toEqual(["vendor", "offer"]);
  expect((await ask("undo_changes", { change_ids: recent.slice(0, 2).map((c: { change_id: string }) => c.change_id) })).undone.map((u: { now: object }) => u.now)).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: offer_id, total_price: 1200, note: null }), expect.objectContaining({ id: florist.id, place: null })]),
  );
  // Its offer goes with it, so it asks first; undone, both are back.
  expect((await ask("remove", { kind: "vendor", ids: [florist.id] })).recap.entries[0]).toMatchObject({ offers: 1, warning: ["has offers: they go too"] });
  await call("remove", { kind: "vendor", ids: [florist.id] });
  const lost = await ask("update_vendor", { vendor_id: florist.id, place: "x" });
  expect(lost.error).toContain("was deleted on");
  const [gone] = (await call("get_recent_changes")).changes;
  expect((await ask("undo_changes", { change_ids: [gone.change_id] })).undone[0].now).toMatchObject({ id: florist.id, name: "Fleurs & Co" });
  expect((await call("get_budget", { search: "fleurs" })).lines[0].offers).toHaveLength(1);

  // ---------- deleting and undoing ----------
  const trial = await ask("add_tasks", { tasks: [{ title: "test MCP" }] });
  expect(trial.added[0].status).toBe("todo");
  expect((await ask("remove", { kind: "task", ids: [trial.added[0].id] })).removed).toEqual([expect.objectContaining({ name: "test MCP" })]);
  expect((await call("list_tasks", { include_done: true })).tasks.map((t: { title: string }) => t.title)).toEqual(["Call the band"]);
  // Typed in Union, with a reply: it asks first, then it goes, then all of it comes back.
  const asked = await ask("remove", { kind: "guest", ids: [lea] });
  expect(asked.recap.entries[0].warning).toEqual([expect.stringContaining("typed in Union"), expect.stringContaining("the reply goes too")]);
  expect((await call("list_guests")).matching).toBe(3);
  await call("remove", { kind: "guest", ids: [lea] });
  expect((await call("list_guests")).matching).toBe(2);
  const [last] = (await call("get_recent_changes")).changes;
  expect(last).toMatchObject({ action: "removed", kind: "guest", assistant: "Test Assistant" });
  expect((await ask("undo_changes", { change_ids: [last.change_id] })).undone).toHaveLength(1);
  expect((await call("list_guests", { search: "lea" })).guests).toEqual([expect.objectContaining({ id: lea, reply: "attending" })]);
  const { data: link } = await seeded.owner.from("guests").select("invite_token").eq("id", lea).single();
  expect(link!.invite_token).toBe(seeded.guests.lea.token);

  // ---------- its limits ----------
  expect((await call("update_guest", { guest_id: crypto.randomUUID(), notes: "x" })).error).toContain("No such guest");
  expect((await call("list_guests", { wedding_id: crypto.randomUUID() })).error).toContain("No such wedding");
  // Its token opens nothing but /api/mcp: not the account, not the database.
  const { url, anonKey } = e2eEnv();
  const account = await fetch(`${url}/auth/v1/user`, {
    method: "PUT", headers: { apikey: anonKey, authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ password: "taken-over-123456" }),
  });
  expect(account.status).toBeGreaterThanOrEqual(400);
  expect((await dataApi(token, "GET", "guests?select=id")).status).toBe(401);
  // Someone's own session is not an assistant's: the server does not take it.
  const own = await fetch(`${baseURL}/api/mcp`, { method: "POST", headers: { authorization: `Bearer ${seeded.ownerSession.access_token}` }, body: "{}" });
  expect(own.status).toBe(401);

  // ---------- the trace ----------
  await page.goto("/today");
  await expect(page.getByRole("region", { name: "Activity" }).getByText("Maya added the task “Call the band” with Test Assistant")).toBeVisible();
  await expect(page.getByRole("region", { name: "Activity" }).getByText("Maya removed the task “test MCP” with Test Assistant")).toBeVisible();
  // Undone from Union too, by hand.
  await page.getByRole("button", { name: "Undo: removed the task “test MCP” with Test Assistant" }).click();
  await expect(page.getByRole("region", { name: "Activity" }).getByRole("status")).toHaveText("Undone.");
  await expect(page.getByRole("region", { name: "Activity" }).getByText("Maya undid a removal made with Test Assistant: the task “test MCP”")).toBeVisible();
  const { data: back_again } = await seeded.owner.from("tasks").select("title").eq("wedding_id", seeded.weddingId).eq("title", "test MCP");
  expect(back_again).toHaveLength(1);
  const { data: log } = await seeded.owner.from("activity_log").select("action_key, action_data").eq("wedding_id", seeded.weddingId).like("action_key", "assistant_%");
  expect(log!.map((l) => `${l.action_key} ${l.action_data.kind} ${l.action_data.name}`)).toEqual(
    expect.arrayContaining(["assistant_changed reply Tom", "assistant_added guest Zoé Martin", "assistant_added budget_line Flowers", "assistant_added moment Set up the tent", "assistant_changed moment The ceremony"]),
  );

  // ---------- taking the access back ----------
  await page.goto("/account/assistants");
  await expect(page.getByText("Test Assistant · Maya (you)")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Disconnect Test Assistant" }).click();
  await expect(page.getByText("No assistant is connected.")).toBeVisible();
  const after = await fetch(`${baseURL}/api/mcp`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: "{}" });
  expect(after.status).toBe(401);
});

// Told that a household books its own place: one call, seen on the Stays page,
// then undone, back to where they were.
test("an assistant says where guests sleep, and it can be undone", async ({ page, baseURL }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", rsvp: "attending" }, { key: "tom", firstName: "Tom" }] });
  const [lea, tom] = [seeded.guests.lea.id, seeded.guests.tom.id];
  const access = await requestAccess(baseURL!, "Stays Assistant");
  await signInAsOwner(page, seeded);
  await page.goto(access.consentPath);
  const back = await access.back(page, () => page.getByRole("button", { name: "Allow", exact: true }).click());
  const { access_token: token } = await access.tokens(back.searchParams.get("code")!);
  const { ask, call } = await connect(baseURL!, token);

  const { data: inn } = await seeded.owner.from("room_blocks").insert({ wedding_id: seeded.weddingId, name: "Inn", capacity_people: 1 }).select("id").single();
  expect(await ask("set_stay", { guest_ids: [lea, tom], where: "place", place_id: inn!.id })).toMatchObject({ saved: [{ to: { place: "Inn" } }, { to: { place: "Inn" } }], place: { places_left: 0, too_many: 1 } });
  expect((await ask("set_stay", { guest_ids: [lea, tom], where: "own_bed" })).saved).toHaveLength(2);
  const lodged = await call("get_stays");
  expect(lodged.find_their_own_bed.flat().map((p: { name: string }) => p.name.split(" ")[0]).sort()).toEqual(["Lea", "Tom"]);
  expect(lodged.no_place_yet.flat().map((p: { id: string }) => p.id)).not.toContain(lea);
  await page.goto("/guests/stays");
  await expect(page.getByRole("heading", { name: "Finding their own bed (2)" })).toBeVisible();
  const moves = (await call("get_recent_changes")).changes.slice(0, 2);
  expect(moves[0]).toMatchObject({ kind: "guest", from: { place: "Inn", own_lodging: false }, to: { place: null, own_lodging: true } });
  expect((await ask("undo_changes", { change_ids: moves.map((c: { change_id: string }) => c.change_id) })).undone.map((u: { now: { sleeps: object } }) => u.now.sleeps)).toEqual([
    expect.objectContaining({ where: "place", place: "Inn" }), expect.objectContaining({ where: "place", place: "Inn" }),
  ]);
});

test("an assistant puts guests and one of the couple in a room and a bed, and undoing follows the person", async ({ page, baseURL }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea", rsvp: "attending" }] });
  const lea = seeded.guests.lea.id;
  const access = await requestAccess(baseURL!, "Rooms Assistant");
  await signInAsOwner(page, seeded);
  await page.goto(access.consentPath);
  const back = await access.back(page, () => page.getByRole("button", { name: "Allow", exact: true }).click());
  const { access_token: token } = await access.tokens(back.searchParams.get("code")!);
  const { ask } = await connect(baseURL!, token);

  const { data: inn } = await seeded.owner.from("room_blocks").insert({ wedding_id: seeded.weddingId, name: "Inn", capacity_people: 4 }).select("id").single();
  const bed = (kind: string, sleeps: number) => ({ id: crypto.randomUUID(), kind, sleeps });
  const { error } = await seeded.owner.rpc("save_stay_rooms", { p_room_block_id: inn!.id, p_rooms: [{ id: crypto.randomUUID(), name: "Blue", note: null, sort_order: 0, beds: [bed("single", 1), bed("single", 1)] }] });
  expect(error).toBeNull();
  const room = (await ask("get_stays")).places[0].rooms[0];
  expect(room.beds.map((b: { name: string }) => b.name)).toEqual(["single 1", "single 2"]);

  // Both in one single bed: saved, and said.
  const done = await ask("set_stay", { guest_ids: [lea, "couple-1"], where: "place", place_id: inn!.id, room_id: room.id, bed_id: room.beds[1].id });
  expect(done.saved.map((s: { to: object }) => s.to)).toEqual([expect.objectContaining({ room: "Blue", bed: "single 2" }), expect.objectContaining({ room: "Blue", bed: "single 2" })]);
  expect(done.room.beds).toEqual([expect.objectContaining({ name: "single 2", too_many: 1 })]);
  expect(done.partner_still_to_place[0].map((p: { id: string }) => p.id)).toEqual(["couple-1", "couple-2"]);

  await page.goto(`/guests/stays?stay=${inn!.id}`);
  await expect(page.getByText("Blue", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Maya/).first()).toBeVisible();
  await page.goto("/today");
  await expect(page.getByText("changed the bed of “Maya” with Rooms Assistant: no bed yet → Inn, Blue, Single bed 2")).toBeVisible();
  // Maya owns the account: the assistant knows who "me" is, whatever the order.
  expect((await ask("get_overview")).you).toMatchObject({ role: "owner", person_id: "couple-1" });

  // Their names are exchanged in Union: undoing still finds Maya.
  expect((await seeded.owner.rpc("swap_partners", { p_wedding_id: seeded.weddingId })).error).toBeNull();
  expect((await ask("get_overview")).you).toMatchObject({ role: "owner", person_id: "couple-2" });
  const change = (await ask("get_recent_changes")).changes.find((c: { kind: string }) => c.kind === "couple_stay");
  expect(change).toMatchObject({ name: "Maya", from: { place: null }, to: { place: "Inn", room: "Blue", bed: "single 2" } });
  expect((await ask("undo_changes", { change_ids: [change.change_id] })).undone).toEqual([expect.objectContaining({ now: { id: "couple-2", name: "Maya", sleeps: { where: "to_house" } } })]);
  expect((await ask("get_stays")).places[0].rooms[0].beds[1].people).toEqual([expect.objectContaining({ id: lea })]);
});

test("refusing sends the organiser back with no access", async ({ page, baseURL }) => {
  const seeded = await seedWedding({ household: [{ key: "lea", firstName: "Lea" }] });
  const access = await requestAccess(baseURL!, "Refused Assistant");
  await signInAsOwner(page, seeded);
  await page.goto(access.consentPath);
  const back = await access.back(page, () => page.getByRole("button", { name: "Refuse" }).click());
  expect(back.searchParams.get("error")).toBe("access_denied");
  expect(back.searchParams.get("code")).toBeNull();
});

// The database holds the limits by itself, even for the token Union keeps to
// itself, should a mistake in the app ever let it out or a tool ask too much.
test("the database refuses an assistant's token what the tools do not offer", async ({ page }) => {
  const seeded = await seedWedding({ wedding: { sms_brevo_api_key: "secret-key" }, household: [{ key: "tom", firstName: "Tom" }] });
  const tom = seeded.guests.tom.id;
  const access = await requestRawAccess("Raw Assistant");
  await signInAsOwner(page, seeded);
  await page.goto(access.consentPath);
  const back = await access.back(page, () => page.getByRole("button", { name: "Allow", exact: true }).click());
  const { access_token: token } = await access.tokens(back.searchParams.get("code")!);

  expect(await (await dataApi(token, "GET", "guests?select=first_name")).json()).toEqual([{ first_name: "Tom" }]);
  for (const [method, path, body] of [
    ["DELETE", `guests?id=eq.${tom}`],
    ["GET", "weddings?select=sms_brevo_api_key"],
    ["POST", "rpc/reset_guest_access", { p_guest_id: tom }],
    ["POST", "rpc/save_budget_quote", { p_wedding_id: seeded.weddingId, p_quote: {}, p_line_ids: [] }],
    ["PATCH", `budget_quotes?wedding_id=eq.${seeded.weddingId}`, { signed_at: null }],
    ["PATCH", `couple_stays?wedding_id=eq.${seeded.weddingId}`, { own_lodging: true }],
    ["DELETE", `budget_suppliers?wedding_id=eq.${seeded.weddingId}`],
  ] as const) {
    expect((await dataApi(token, method, path, body)).status, `${method} ${path}`).toBe(403);
  }
  const embedded = await dataApi(token, "GET", "guests?select=first_name,weddings(sms_brevo_api_key)");
  expect(await embedded.text()).not.toContain("secret-key");
});

test("an assistant can only register through Union, which asks for a safe way back", async ({ baseURL }) => {
  const redirect_uris = ["https://assistant.example/callback"];
  const { url, anonKey } = e2eEnv();
  const direct = await fetch(`${url}/auth/v1/oauth/clients/register`, {
    method: "POST", headers: { apikey: anonKey, "content-type": "application/json" }, body: JSON.stringify({ client_name: "Direct", redirect_uris, token_endpoint_auth_method: "none" }),
  });
  expect(direct.status).toBeGreaterThanOrEqual(400);
  const unsafe = await fetch(`${baseURL}/oauth/register`, { method: "POST", body: JSON.stringify({ client_name: "Unsafe", redirect_uris: ["http://assistant.example/callback"] }) });
  expect(unsafe.status).toBe(400);
});
