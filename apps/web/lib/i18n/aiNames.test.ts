import { describe, expect, it } from "vitest";
import { getDictionary, LOCALES } from "./index";

// Union's AI and the one the organiser already uses are told apart by name
// only, so the names must hold wherever they are said.
describe("the two AIs on the You screen", () => {
  it.each(LOCALES)("have different names, and the consent page sends to the right one (%s)", (locale) => {
    const { account } = getDictionary(locale);
    expect(account.unionTitle).not.toBe(account.assistants.title);
    expect(account.unionTitle).toContain("Union");
    // "You can disconnect it under You › Your own AI": the row's exact name.
    expect(account.consent.stop).toContain(`› ${account.assistants.title}.`);
  });
});
