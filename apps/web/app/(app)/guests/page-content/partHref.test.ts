import { describe, expect, it } from "vitest";
import { detailsWritten, type EditablePage } from "@/lib/guestPageData";
import { partHref } from "./partHref";

const page = (patch: Partial<EditablePage> = {}) =>
  ({ venue_intro: {}, dress_more: {}, venue_facts: [], dress_looks: [], cover_photo: null, venue_photo: null, ...patch }) as EditablePage;

describe("the parts of the guest page", () => {
  it("opens the card in its own editor, the others one at a time", () => {
    expect(partHref("card")).toBe("/guests/faire-part");
    expect(partHref("dress")).toBe("/guests/page-content?part=dress");
  });

  it("knows when photos or details were given", () => {
    expect(detailsWritten(page())).toBe(false);
    expect(detailsWritten(page({ cover_photo: "w/1.png" }))).toBe(true);
    expect(detailsWritten(page({ venue_intro: { fr: "Trois jours" } }))).toBe(true);
    expect(detailsWritten(page({ dress_looks: [{ title: { fr: "Lin" }, text: {} }] }))).toBe(true);
  });
});
