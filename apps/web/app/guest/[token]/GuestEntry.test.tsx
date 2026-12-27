// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GuestPaper, Invitation } from "@union/shared";
import { LocaleProvider } from "@/lib/i18n/client";

/**
 * The order a guest meets things on their personal link: the invitation
 * first, then the hub. The link itself identifies the guest, so there is no
 * identity step, and a missing email never blocks the way (it is asked for
 * when the guest replies).
 */

const harness = vi.hoisted(() => ({
  rpc: vi.fn(() => Promise.resolve({ data: null, error: null })),
}));

vi.mock("@/lib/supabaseClient", () => ({
  getBrowserSupabase: () => ({
    auth: { getSession: () => Promise.resolve({ data: { session: null } }) },
    rpc: harness.rpc,
  }),
}));

// The hub is huge and has its own concerns; here it only has to be reached.
// It renders the real paper switch it is handed, as its preview band does.
vi.mock("./GuestPortal", async () => {
  const { PaperSwitch } = await import("./PaperSwitch");
  return {
    GuestPortal: ({ paper }: { paper?: { value: GuestPaper; onChange: (p: GuestPaper) => void } }) => (
      <>
        <p>the hub</p>
        {paper ? <PaperSwitch paper={paper.value} onPaper={paper.onChange} /> : null}
      </>
    ),
  };
});
// The medallion page has its own browser test (guest-medallion.spec.ts).
vi.mock("./medallion/MedallionPage", () => ({ MedallionPage: () => <p>the medallion</p> }));
// So does the carton (guest-carton.spec.ts).
vi.mock("./carton/CartonPage", () => ({ CartonPage: () => <p>the carton</p> }));

import { GuestEntry } from "./GuestEntry";
import type { DBInvitation } from "./page";

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = vi.fn(); // jsdom does not implement it
  harness.rpc.mockClear();
});
afterEach(cleanup);

const invitation = (seen: boolean, modules?: Record<string, boolean>, template?: string): DBInvitation =>
  ({
    wedding: {
      partner_one: "Maya",
      partner_two: "Daniel",
      first_day: "2027-06-12",
      last_day: "2027-06-12",
      venue_name: null,
      address_visibility: "hidden",
      address: null,
      guest_modules: modules,
    },
    guest: {
      id: "guest-1",
      first_name: "Claire",
      last_name: "Martin",
      welcome_seen_at: seen ? "2026-10-01T10:00:00Z" : null,
    },
    guest_page: template ? { page: { template }, moments: [], faq: [], stays: [] } : undefined,
  }) as unknown as Invitation as DBInvitation;

const entry = (opts: {
  seen: boolean;
  emailMissing?: boolean;
  isDemo?: boolean;
  modules?: Record<string, boolean>;
  chosen?: string;
  asked?: string;
  paper?: string;
  preview?: boolean;
}) =>
  render(
    <LocaleProvider initialLocale="en">
      <GuestEntry
        token="tok"
        invitation={invitation(opts.seen, opts.modules, opts.chosen)}
        isDemo={opts.isDemo ?? false}
        emailMissing={opts.emailMissing ?? false}
        template={opts.asked}
        paper={opts.paper}
        preview={opts.preview}
      />
    </LocaleProvider>,
  );

// Nothing is written for this wedding and carpooling is off by default: the
// page has no part to read, so the faire-part ends on "respond" alone.
const respond = () => screen.getByRole("button", { name: "Respond to the invitation" });

describe("GuestEntry", () => {
  it("shows the invitation, then the hub, with no identity step", async () => {
    entry({ seen: false });

    expect(document.querySelector(".greet")).toHaveTextContent("Claire,");
    expect(screen.queryByText("the hub")).not.toBeInTheDocument();

    fireEvent.click(respond());
    expect(await screen.findByText("the hub")).toBeInTheDocument();
    expect(screen.queryByText(/Continue as/)).not.toBeInTheDocument();
  });

  it("never stops a guest without an email on the way to the hub", async () => {
    entry({ seen: false, emailMissing: true });

    fireEvent.click(respond());
    expect(await screen.findByText("the hub")).toBeInTheDocument();
  });

  it("goes straight to the hub when there is nothing to check", async () => {
    entry({ seen: false });
    fireEvent.click(respond());
    expect(await screen.findByText("the hub")).toBeInTheDocument();
  });

  it("skips the welcome for a guest whose invitation says they have seen it", async () => {
    entry({ seen: true });

    expect(screen.queryByRole("button", { name: "Respond to the invitation" })).not.toBeInTheDocument();
    expect(await screen.findByText("the hub")).toBeInTheDocument();
  });

  it("goes on to the page from the faire-part, once the page has a part to read", async () => {
    // Carpooling turned on: a part that always has something to show.
    entry({ seen: false, modules: { travel: true } });
    expect(screen.getByRole("button", { name: "Reply right away" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See the rest" }));
    expect(await screen.findByText("the hub")).toBeInTheDocument();
  });

  it("ends on respond alone when the page has nothing to read, as before", async () => {
    entry({ seen: false });
    expect(screen.queryByRole("button", { name: "See the rest" })).not.toBeInTheDocument();
    fireEvent.click(respond());
    expect(await screen.findByText("the hub")).toBeInTheDocument();
  });

  it("records the welcome as seen on the guest's invitation", async () => {
    entry({ seen: false });
    fireEvent.click(respond());
    await waitFor(() =>
      expect(harness.rpc).toHaveBeenCalledWith("mark_welcome_seen", { p_token: "tok" }),
    );
  });

  it("records nothing for the demo guest", () => {
    entry({ seen: false, isDemo: true });
    fireEvent.click(respond());
    expect(harness.rpc).not.toHaveBeenCalled();
  });

  it("opens the medallion page without the envelope when the couple chose it", () => {
    entry({ seen: false, chosen: "medallion" });
    expect(screen.getByText("the medallion")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Respond to the invitation" })).not.toBeInTheDocument();
  });

  it("lets ?template= try a look over the couple's choice, and ignores an unknown one", () => {
    entry({ seen: false, chosen: "medallion", asked: "classic" });
    expect(screen.queryByText("the medallion")).not.toBeInTheDocument();
    expect(respond()).toBeInTheDocument();
    cleanup();
    entry({ seen: false, asked: "medallion" });
    expect(screen.getByText("the medallion")).toBeInTheDocument();
    cleanup();
    entry({ seen: false, chosen: "medallion", asked: "nope" });
    expect(screen.getByText("the medallion")).toBeInTheDocument();
  });

  it("prints the faire-part on the paper ?paper= asks for, the fine grain otherwise", () => {
    const paper = (c: HTMLElement) => c.querySelector("[data-paper]")?.getAttribute("data-paper");
    const { container } = entry({ seen: false });
    expect(paper(container)).toBe("grain");
    cleanup();
    expect(paper(entry({ seen: false, paper: "cotton" }).container)).toBe("cotton");
    expect(paper(entry({ seen: false, paper: "cards" }).container)).toBe("cards");
    cleanup();
    expect(paper(entry({ seen: false, paper: "linen" }).container)).toBe("grain");
  });

  it("lets the organiser's preview switch the paper from its band, and only the preview", async () => {
    const replace = vi.spyOn(window.history, "replaceState");
    const { container } = entry({ seen: true, isDemo: true, preview: true });
    const papers = screen.getByRole("group", { name: "Paper (on trial)" });
    expect(within(papers).getByRole("button", { name: "Fine grain" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(papers).getByRole("button", { name: "Cotton board" }));
    expect(container.querySelector("[data-paper]")).toHaveAttribute("data-paper", "cotton");
    expect(within(papers).getByRole("button", { name: "Cotton board" })).toHaveAttribute("aria-pressed", "true");
    expect(String(replace.mock.calls.at(-1)?.[2])).toMatch(/[?&]paper=cotton\b/);
    // The third paper on trial: cotton cards, each section a card on the fine grain.
    expect(within(papers).getAllByRole("button").map((b) => b.textContent)).toEqual(["Fine grain", "Cotton board", "Cotton cards"]);
    fireEvent.click(within(papers).getByRole("button", { name: "Cotton cards" }));
    expect(container.querySelector("[data-paper]")).toHaveAttribute("data-paper", "cards");
    expect(within(papers).getByRole("button", { name: "Cotton cards" })).toHaveAttribute("aria-pressed", "true");
    expect(String(replace.mock.calls.at(-1)?.[2])).toMatch(/[?&]paper=cards\b/);
    replace.mockRestore();
    cleanup();
    entry({ seen: true, isDemo: true });
    expect(screen.queryByRole("group", { name: "Paper (on trial)" })).not.toBeInTheDocument();
  });

  it("opens on the carton when the couple chose it, or when it is being tried", () => {
    entry({ seen: false, chosen: "carton" });
    expect(screen.getByText("the carton")).toBeInTheDocument();
    cleanup();
    entry({ seen: false, asked: "carton" });
    expect(screen.getByText("the carton")).toBeInTheDocument();
  });
});
