import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadInvitation } from "./loadInvitation";

/** A Supabase client answering the guest-link RPCs, with the email status
 *  given. The guest page fails to load, so no photo is signed. */
function client(emailStatus: Record<string, unknown>) {
  const answers: Record<string, { data: unknown; error: unknown }> = {
    get_invitation: {
      data: {
        wedding: { partner_one: "Maya", partner_two: "Daniel" },
        guest: { id: "g", first_name: "Julie" },
        companions: [],
        rsvp_form: null,
        rsvp_reconfirmation: null,
      },
      error: null,
    },
    get_invitation_rsvp_forms: { data: { primary: null, reconfirmation: null }, error: null },
    get_guest_email_status: { data: emailStatus, error: null },
    get_guest_page: { data: null, error: { message: "not loaded" } },
  };
  return { rpc: (name: string) => Promise.resolve(answers[name]) } as unknown as SupabaseClient;
}

describe("loadInvitation, the email on file (#77)", () => {
  it("passes on the masked email and whether the guest gave it", async () => {
    const loaded = await loadInvitation(
      client({ status: "ok", email_missing: false, email_hint: "j•••@gmail.com", email_given_by_guest: true }),
      "tok",
      null,
    );
    expect(loaded?.emailMissing).toBe(false);
    expect(loaded?.invitation.guest_email).toEqual({ hint: "j•••@gmail.com", given_by_guest: true });
  });

  it("says an email the couple entered was not given by the guest", async () => {
    const loaded = await loadInvitation(
      client({ status: "ok", email_missing: false, email_hint: "m•••@example.com", email_given_by_guest: false }),
      "tok",
      null,
    );
    expect(loaded?.invitation.guest_email).toEqual({ hint: "m•••@example.com", given_by_guest: false });
  });

  it("has nothing to show when there is no email", async () => {
    const loaded = await loadInvitation(
      client({ status: "ok", email_missing: true, email_hint: null, email_given_by_guest: false }),
      "tok",
      null,
    );
    expect(loaded?.emailMissing).toBe(true);
    expect(loaded?.invitation.guest_email).toBeUndefined();
  });

  it("works with a server older than the hint", async () => {
    const loaded = await loadInvitation(client({ status: "ok", email_missing: false }), "tok", null);
    expect(loaded?.emailMissing).toBe(false);
    expect(loaded?.invitation.guest_email).toBeUndefined();
  });
});
