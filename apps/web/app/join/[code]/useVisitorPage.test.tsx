// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/lib/i18n/client";
import type { WeddingPageData } from "@/app/guest/[token]/weddingPage";

const harness = vi.hoisted(() => ({ responses: 0 }));
vi.mock("@/components/guest/WelcomeGate", () => ({ useWelcomeResponses: () => harness.responses }));
vi.mock("./JoinExperience", () => ({ JoinExperience: () => null }));

import { useVisitorPage } from "./useVisitorPage";

const page = (form: Record<string, unknown> | null = null) =>
  ({ wedding: { partner_one: "Maya", partner_two: "Daniel", allow_rsvp_maybe: true }, rsvp_form: form }) as unknown as WeddingPageData;

const open = (data = page()) =>
  renderHook(() => useVisitorPage({ code: "abc", page: data, look: "classic" }), {
    wrapper: ({ children }) => <LocaleProvider initialLocale="en">{children}</LocaleProvider>,
  }).result;

const nextFrame = () => act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
const nameStep = (state: ReturnType<typeof useVisitorPage>) => state.overlays.props;

beforeEach(() => {
  harness.responses = 0;
});

describe("useVisitorPage", () => {
  it("knows nobody, and has nothing of a guest's space", async () => {
    const state = open();
    await nextFrame();
    expect(state.current).toMatchObject({
      audience: "visitor",
      guestFirstName: null,
      companions: [],
      otherForms: [],
      reply: { status: "pending", companions: {} },
      overlayOpen: false,
      coupleNames: "Maya & Daniel",
      allowMaybe: true,
    });
  });

  it("asks the name to reply, keeping the answer, and closes back on the page", () => {
    const state = open();
    act(() => state.current.openRsvp("primary", "maybe"));
    expect(state.current.overlayOpen).toBe(true);
    expect(nameStep(state.current)).toMatchObject({ code: "abc", toReply: true, answer: "maybe" });
    act(() => nameStep(state.current).onClose());
    expect(state.current.overlayOpen).toBe(false);
  });

  it("leads someone who has replied to their own invitation, not to the RSVP", () => {
    const state = open();
    act(() => state.current.onFindInvitation?.());
    expect(nameStep(state.current)).toMatchObject({ toReply: false, answer: undefined });
  });

  it("opens the name step on 'Respond to the invitation'", async () => {
    harness.responses = 1;
    const state = open();
    await nextFrame();
    expect(nameStep(state.current)).toMatchObject({ toReply: true });
  });

  it("stays on the page when replies are closed", async () => {
    harness.responses = 1;
    const state = open(page({ published: true, opens_at: null, closes_at: "2020-01-01T00:00:00Z" }));
    await nextFrame();
    expect(state.current.rsvpWindow).toBe("closed");
    expect(state.current.overlayOpen).toBe(false);
  });
});
