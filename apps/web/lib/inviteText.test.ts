import { describe, expect, it } from "vitest";
import { getDictionary } from "./i18n";
import { inviteErrorText, inviteNotice } from "./inviteText";

const t = getDictionary("en").plan;

describe("inviteNotice", () => {
  it("says whether the email left, and why it did not", () => {
    expect(inviteNotice({ delivered: true }, "a@b.co", t)).toEqual({ tone: "ok", text: t.inviteSent("a@b.co") });
    expect(inviteNotice({ delivered: false }, "a@b.co", t)).toEqual({ tone: "warn", text: t.inviteSavedNotSent });
    expect(inviteNotice({ delivered: false, failure: "rate_limited" }, "a@b.co", t)).toEqual({ tone: "warn", text: t.inviteSavedRateLimited });
  });
});

describe("inviteErrorText", () => {
  it("names what the inviter can act on, and nothing else", () => {
    expect(inviteErrorText(new Error("Already invited."), t)).toBe(t.inviteDuplicate);
    expect(inviteErrorText(new Error("Can't invite yourself."), t)).toBe(t.inviteSelf);
    expect(inviteErrorText(new Error("smtp down"), t)).toBe(t.inviteError);
    expect(inviteErrorText("odd", t)).toBe(t.inviteError);
  });
});
