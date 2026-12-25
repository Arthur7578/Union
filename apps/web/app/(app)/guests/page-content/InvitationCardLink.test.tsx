// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { GuestPageTemplate } from "@union/shared";
import { LocaleProvider } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { InvitationCardLink } from "./InvitationCardLink";

afterEach(cleanup);

const link = (template: GuestPageTemplate, locale: Locale) => {
  render(
    <LocaleProvider initialLocale={locale}>
      <InvitationCardLink template={template} />
    </LocaleProvider>,
  );
  return screen.getByRole("link");
};

describe("InvitationCardLink", () => {
  it("under the classic look, says guests open the card first", () => {
    const card = link("classic", "fr");
    expect(card).toHaveAttribute("href", "/guests/faire-part");
    expect(card).toHaveTextContent("Le texte du carton que vos invités ouvrent en premier.");
  });

  it.each([
    ["medallion", "fr", "Avec l'allure Médaillon, seuls les invités qui arrivent par le lien de groupe voient ce carton."],
    ["carton", "fr", "Avec l'allure Carton, seuls les invités qui arrivent par le lien de groupe voient ce carton."],
    ["medallion", "en", "With the Medallion look, only guests who arrive through the group link see this card."],
  ] as const)("under the %s look (%s), says only the group link shows it", (template, locale, text) => {
    const card = link(template, locale);
    expect(card).toHaveAttribute("href", "/guests/faire-part");
    expect(card).toHaveTextContent(text);
  });
});
