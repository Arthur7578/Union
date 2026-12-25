// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Wedding } from "@union/shared";

const harness = vi.hoisted(() => ({ updateWedding: vi.fn() }));

vi.mock("@/lib/data", () => ({ updateWedding: harness.updateWedding }));

import { ExtraGuestsRights } from "./ExtraGuestsRights";

const wedding = (patch: Partial<Wedding> = {}): Wedding => ({
  address_area: null,
  address_city: null,
  address_country: null,
  address_line: null,
  address_postal_code: null,
  address_visibility: "hidden",
  allow_guests_add_children: true,
  allow_guests_add_partner: false,
  allow_rsvp_maybe: false,
  autonomy: "ask",
  ceremony_reserved_rows: 0,
  ceremony_rows: 10,
  ceremony_chairs_per_side: 5,
  created_at: "2026-08-20T00:00:00.000Z",
  default_locale: "en",
  first_day: null,
  last_day: null,
  faire_part_copy: {},
  guest_count_target: null,
  guest_join_auth_mode: "secure",
  guest_modules: {},
  id: "wedding-1",
  join_code: "TEST26",
  max_children_per_guest: 3,
  owner_id: "owner-1",
  owner_partner: 1,
  partner_collaborator_id: null,
  partner_one: "Maya",
  partner_two: "Daniel",
  rsvp_form_questions: null,
  sms_brevo_api_key: null,
  sms_sender: null,
  sms_template: null,
  style_vibe: null,
  venue_address: null,
  venue_name: null,
  ...patch,
});

// The plus-one and children defaults, folded into the RSVP form editor from
// the old /guests/permissions page (docs/product/organiser-ia.md, step 2).
describe("ExtraGuestsRights", () => {
  const refresh = vi.fn();

  beforeEach(() => {
    refresh.mockReset().mockResolvedValue(undefined);
    harness.updateWedding.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => cleanup());

  it("shows the stored defaults and the stored cap", () => {
    render(<ExtraGuestsRights wedding={wedding()} refresh={refresh} />);
    expect(screen.getByRole("switch", { name: "Guests may add a partner by default" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Guests may add children by default" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /Cap at/ })).toBeChecked();
    expect(screen.getByRole("spinbutton", { name: "Most children per guest" })).toHaveValue(3);
  });

  it("saves a partner default on the spot", async () => {
    render(<ExtraGuestsRights wedding={wedding()} refresh={refresh} />);
    fireEvent.click(screen.getByRole("switch", { name: "Guests may add a partner by default" }));
    await waitFor(() => expect(harness.updateWedding).toHaveBeenCalledWith("wedding-1", { allow_guests_add_partner: true }));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("says the stored cap is saved, and saves a new one clamped to the ceiling", async () => {
    const view = render(<ExtraGuestsRights wedding={wedding()} refresh={refresh} />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    fireEvent.change(screen.getByRole("spinbutton", { name: "Most children per guest" }), { target: { value: "500" } });
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save the cap" }));
    await waitFor(() => expect(harness.updateWedding).toHaveBeenCalledWith("wedding-1", { max_children_per_guest: 50 }));
    // Once the wedding reads back the new cap, the box shows it as saved.
    view.rerender(<ExtraGuestsRights wedding={wedding({ max_children_per_guest: 50 })} refresh={refresh} />);
    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(screen.getByRole("spinbutton", { name: "Most children per guest" })).toHaveValue(50);
  });

  it("refuses a cap that isn't a whole number, without writing", async () => {
    render(<ExtraGuestsRights wedding={wedding({ max_children_per_guest: null })} refresh={refresh} />);
    fireEvent.click(screen.getByRole("radio", { name: /Cap at/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save the cap" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Enter a whole number of children/);
    expect(harness.updateWedding).not.toHaveBeenCalled();
  });

  it("drops the cap when 'No cap' is picked", async () => {
    render(<ExtraGuestsRights wedding={wedding()} refresh={refresh} />);
    fireEvent.click(screen.getByRole("radio", { name: /No cap/ }));
    await waitFor(() => expect(harness.updateWedding).toHaveBeenCalledWith("wedding-1", { max_children_per_guest: null }));
  });

  it("clears a stored cap when children are turned off", async () => {
    render(<ExtraGuestsRights wedding={wedding()} refresh={refresh} />);
    fireEvent.click(screen.getByRole("switch", { name: "Guests may add children by default" }));
    await waitFor(() =>
      expect(harness.updateWedding).toHaveBeenCalledWith("wedding-1", {
        allow_guests_add_children: false,
        max_children_per_guest: null,
      }),
    );
  });

  it("hides the cap while children aren't allowed, and says a write failed", async () => {
    harness.updateWedding.mockRejectedValueOnce(new Error("offline"));
    render(<ExtraGuestsRights wedding={wedding({ allow_guests_add_children: false })} refresh={refresh} />);
    expect(screen.queryByRole("group", { name: "Children per guest" })).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Guests may add a partner by default" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("offline");
  });
});
