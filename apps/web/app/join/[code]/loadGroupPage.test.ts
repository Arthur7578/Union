import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { loadGroupPage } from "./loadGroupPage";

const server = (data: unknown, error: unknown = null) => {
  const rpc = vi.fn(() => Promise.resolve({ data, error }));
  return { rpc, client: { rpc } as unknown as SupabaseClient };
};
const wedding = { partner_one: "Maya", partner_two: "Daniel" };

const COVER = "20000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000001.jpg";

describe("loadGroupPage", () => {
  it("reads the page by its code, photos signed, the reply without questions", async () => {
    const { rpc, client } = server({
      wedding,
      guest_page: { page: { template: "carton", cover_photo: COVER }, moments: [], faq: [], stays: [] },
      rsvp_form: { title: { en: "Join us" }, published: true, opens_at: null, closes_at: "2027-05-01T00:00:00Z" },
    });
    const signer = {
      storage: {
        from: () => ({
          createSignedUrls: (paths: string[]) =>
            Promise.resolve({ data: paths.map((path) => ({ path, signedUrl: `signed:${path}` })), error: null }),
        }),
      },
    };
    const page = await loadGroupPage(client, "abc", signer);
    expect(rpc).toHaveBeenCalledWith("get_wedding_page_by_join_code", { p_join_code: "abc" });
    expect(page?.wedding).toEqual(wedding);
    expect(page?.guest_page?.page?.template).toBe("carton");
    expect(page?.guest_page?.photos?.cover).toBe(`signed:${COVER}`);
    expect(page?.rsvp_form).toMatchObject({ title: { en: "Join us" }, published: true, questions: [], answers: null });
  });

  it("says when the couple has no RSVP form yet", async () => {
    const page = await loadGroupPage(server({ wedding, guest_page: null, rsvp_form: null }).client, "abc", null);
    expect(page?.rsvp_form).toBeNull();
  });

  it("gives nothing for an unknown code, nor when the server does not know the function", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadGroupPage(server(null).client, "nope", null)).toBeNull();
    expect(await loadGroupPage(server(null, { code: "PGRST202" }).client, "abc", null)).toBeNull();
    quiet.mockRestore();
  });
});
