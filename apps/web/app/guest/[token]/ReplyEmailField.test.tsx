// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/lib/i18n/client";
import { markGroupLinkArrival } from "@/lib/groupLinkArrival";
import type { DBInvitation } from "./page";

/**
 * The email a guest without one gives when they reply (#77): checked before
 * the guest is asked whether it is right, saved once they say so, and said
 * back on the RSVP's thank-you screen.
 */

const harness = vi.hoisted(() => ({
  status: "ok",
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabaseClient", () => ({
  getBrowserSupabase: () => ({ rpc: harness.rpc }),
}));

import { useReplyEmail } from "./ReplyEmailField";

beforeEach(() => {
  window.sessionStorage.clear();
  harness.status = "ok";
  harness.rpc.mockReset();
  harness.rpc.mockImplementation(() => Promise.resolve({ data: { status: harness.status }, error: null }));
});

const hook = (opts: { emailMissing?: boolean; onFile?: DBInvitation["guest_email"]; isDemo?: boolean } = {}) =>
  renderHook(
    () =>
      useReplyEmail({
        token: "tok",
        emailMissing: opts.emailMissing ?? true,
        onFile: opts.onFile,
        isDemo: opts.isDemo ?? false,
      }),
    { wrapper: ({ children }) => <LocaleProvider initialLocale="en">{children}</LocaleProvider> },
  );

describe("useReplyEmail", () => {
  it("lets a guest on their personal link skip it", () => {
    const { result } = hook();
    expect(result.current.show).toBe(true);
    expect(result.current.check()).toBe("skip");
  });

  it("requires it from a guest who came through the group link", () => {
    markGroupLinkArrival("tok");
    const { result } = hook();
    let checked: ReturnType<typeof result.current.check> = "skip";
    act(() => {
      checked = result.current.check();
    });
    expect(checked).toBe(false);
    expect(result.current.error).toBe("Please enter your email so the couple can reach you.");
  });

  it("asks for a fix before confirming a malformed address", () => {
    const { result } = hook();
    act(() => result.current.setEmail("julie@"));
    let checked: ReturnType<typeof result.current.check> = "skip";
    act(() => {
      checked = result.current.check();
    });
    expect(checked).toBe(false);
    expect(result.current.error).toBe("That doesn't look like an email address.");
  });

  it("has a well-formed address confirmed before anything is saved", () => {
    const { result } = hook();
    act(() => result.current.setEmail("julie@example.com"));
    expect(result.current.check()).toBe("confirm");
    expect(harness.rpc).not.toHaveBeenCalled();
  });

  it("saves the confirmed address and says it back", async () => {
    const { result } = hook();
    let ok = false;
    await act(async () => {
      ok = await result.current.save("Julie@Example.com ");
    });
    expect(ok).toBe(true);
    expect(harness.rpc).toHaveBeenCalledWith("set_guest_email", { p_token: "tok", p_email: "Julie@Example.com" });
    expect(result.current.show).toBe(false);
    expect(result.current.shown).toBe("julie@example.com");
  });

  it("doesn't say back an address that wasn't saved because another got there first", async () => {
    harness.status = "email_already_set";
    const { result } = hook();
    await act(async () => {
      await result.current.save("julie@example.com");
    });
    expect(result.current.show).toBe(false);
    expect(result.current.shown).toBeNull();
  });

  it("keeps the guest on the step when the save fails", async () => {
    harness.rpc.mockImplementation(() => Promise.resolve({ data: null, error: { message: "down" } }));
    const { result } = hook();
    let ok = true;
    await act(async () => {
      ok = await result.current.save("julie@example.com");
    });
    expect(ok).toBe(false);
    expect(result.current.show).toBe(true);
    expect(result.current.error).toBe("We couldn't save your email. Please try again.");
  });

  it("saves nothing for the demo guest, but says it back", async () => {
    const { result } = hook({ isDemo: true });
    await act(async () => {
      await result.current.save("julie@example.com");
    });
    expect(harness.rpc).not.toHaveBeenCalled();
    expect(result.current.shown).toBe("julie@example.com");
  });

  it("says back, masked, an email the guest gave on an earlier visit", () => {
    const { result } = hook({ emailMissing: false, onFile: { hint: "j•••@example.com", given_by_guest: true } });
    expect(result.current.show).toBe(false);
    expect(result.current.shown).toBe("j•••@example.com");
  });

  it("says nothing of an email the couple entered", () => {
    const { result } = hook({ emailMissing: false, onFile: { hint: "m•••@example.com", given_by_guest: false } });
    expect(result.current.shown).toBeNull();
  });
});
