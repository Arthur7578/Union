import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GuestPageTemplate, Wedding } from "@union/shared";

const loadGroupPage = vi.fn();
vi.mock("@/app/join/[code]/loadGroupPage", () => ({ loadGroupPage: (...args: unknown[]) => loadGroupPage(...args) }));

import { loadOwnPage } from "./loadOwnPage";

const wedding = { id: "w", join_code: "JOINME", allow_guests_add_partner: false, allow_guests_add_children: false, max_children_per_guest: null } as Wedding;

/** A client whose tables answer with these results. */
function client(results: Record<string, { data: unknown; error: unknown }>) {
  return {
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        maybeSingle: () => Promise.resolve(results[table]),
        then: (done: (r: unknown) => unknown) => Promise.resolve(results[table]).then(done),
      };
      return query;
    },
  } as unknown as SupabaseClient;
}

const ok = { forms: { data: [], error: null }, guest_pages: { data: { shuttle: { fr: "15 h" } }, error: null } };
const onFile = (template: GuestPageTemplate) =>
  loadGroupPage.mockResolvedValue({ wedding: {}, rsvp_form: null, guest_page: { page: { template, shuttle: null }, moments: [], faq: [], stays: [] } });

beforeEach(() => {
  loadGroupPage.mockReset();
  onFile("classic");
});

describe("loadOwnPage", () => {
  it("reads the page by the wedding's group link, for the guest it names", async () => {
    const own = await loadOwnPage(client(ok), wedding, null, "Camille");
    expect(loadGroupPage.mock.calls[0][1]).toBe("JOINME");
    expect(own?.guest.first_name).toBe("Camille");
  });

  it("gives the shuttle by the look tried, else by the one on file", async () => {
    const shuttle = async (tried: GuestPageTemplate | null) => (await loadOwnPage(client(ok), wedding, tried, "Camille"))?.guest_page?.page?.shuttle;
    expect(await shuttle(null)).toBeNull();
    expect(await shuttle("carton")).toEqual({ fr: "15 h" });
    onFile("carton");
    expect(await shuttle(null)).toEqual({ fr: "15 h" });
    expect(await shuttle("medallion")).toBeNull();
  });

  it("works before the couple wrote anything", async () => {
    expect(await loadOwnPage(client({ ...ok, guest_pages: { data: null, error: null } }), wedding, "carton", "Camille")).not.toBeNull();
  });

  it("is null when the link opens nothing, and fails aloud when a read fails", async () => {
    const failed = { data: null, error: new Error("no") };
    await expect(loadOwnPage(client({ ...ok, forms: failed }), wedding, null, "C")).rejects.toThrow("no");
    await expect(loadOwnPage(client({ ...ok, guest_pages: failed }), wedding, null, "C")).rejects.toThrow("no");
    loadGroupPage.mockResolvedValue(null);
    expect(await loadOwnPage(client(ok), wedding, null, "C")).toBeNull();
  });
});
