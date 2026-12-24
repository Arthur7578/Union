import { describe, expect, it } from "vitest";
import { PREVIEW_HOME, previewExit, previewHrefFrom } from "./previewExit";

describe("previewExit", () => {
  it("leads back to the screen that opened the preview in its own tab", () => {
    const { search } = new URL(previewHrefFrom("/guests/forms/form-1"), "https://union.test");
    expect(previewExit(search)).toBe("/guests/forms/form-1");
  });

  it("leads to the guest page settings when nothing is said", () => {
    expect(previewExit("")).toBe(PREVIEW_HOME);
    expect(previewExit("?template=medallion")).toBe(PREVIEW_HOME);
  });

  it("never leaves the Guests screens", () => {
    for (const from of ["https://evil.test", "//evil.test", "/guests//evil.test", "/guests/../sign-in", "/guestsx", "javascript:alert(1)", "/account"]) {
      expect(previewExit(`?from=${encodeURIComponent(from)}`), from).toBe(PREVIEW_HOME);
    }
  });
});
