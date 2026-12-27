// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getDictionary, type Locale } from "@/lib/i18n";
import { LocaleProvider } from "@/lib/i18n/client";
import { TravelSection, sampleTrips } from "./TravelSection";

afterEach(cleanup);

const board = (locale: Locale, firstDay: string | null = "2027-09-18") =>
  render(
    <LocaleProvider initialLocale={locale}>
      <TravelSection guestName="Claire Martin" firstDay={firstDay} />
    </LocaleProvider>,
  );

describe("the carpool board", () => {
  it("reads in the guest's language, trips included", () => {
    board("fr");
    expect(screen.getByText("Départ : Aéroport de Marseille (MRS) · 18 septembre")).toBeInTheDocument();
    expect(screen.getByText("Voiture de location · 2 places disponibles")).toBeInTheDocument();
    expect(screen.getByText("Cherche une place")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/Driving|seats|Sept |Landing|Leaving|Request/);
    cleanup();
    board("en");
    expect(screen.getByText("From Lyon · September 17")).toBeInTheDocument();
    expect(screen.getByText("Driving · 3 seats open")).toBeInTheDocument();
  });

  it("dates the trips around the wedding, and not at all without a date", () => {
    const { samples } = getDictionary("en").travelFlow;
    expect(sampleTrips(samples, "2027-03-01").map((trip) => trip.day)).toEqual(["2027-02-28", "2027-03-01", "2027-03-01"]);
    board("en", null);
    expect(screen.getByText("From Lyon")).toBeInTheDocument();
  });

  it("asks for one trip's contact, and says so on that one alone", () => {
    board("fr");
    fireEvent.click(screen.getAllByRole("button", { name: "Demander le contact" })[0]);
    expect(screen.getByRole("dialog", { name: "Demande envoyée" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Demander le contact" })).toHaveLength(2);
  });
});
