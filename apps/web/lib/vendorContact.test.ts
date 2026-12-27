import { describe, expect, it } from "vitest";
import { contactName, emailUrl, phoneUrl, websiteName, websiteUrl } from "@union/shared";

describe("reaching a vendor", () => {
  it("opens a website however it was typed, and nothing that is not a web page", () => {
    expect(websiteUrl("lilac-studio.example")).toBe("https://lilac-studio.example/");
    expect(websiteUrl(" http://lilac.example/shop?a=1 ")).toBe("http://lilac.example/shop?a=1");
    for (const no of ["", null, "lilac", "two words.example", "javascript:alert(1)", "javascript:alert.example", "data:text/html,x.y", "someone@lilac.example"]) {
      expect(websiteUrl(no), String(no)).toBeNull();
    }
  });
  it("shows a website without its beginning", () => {
    expect(websiteName("https://www.lilac.example/")).toBe("lilac.example");
  });
  it("dials a number written any way", () => {
    expect(phoneUrl("06 12.34-56 78")).toBe("tel:0612345678");
    expect(phoneUrl("+33 (0)6 12 34 56 78")).toBe("tel:+33612345678");
    expect(phoneUrl("(01) 23 45")).toBe("tel:012345");
    expect([phoneUrl("ask"), phoneUrl(null)]).toEqual([null, null]);
  });
  it("writes to an address, and adds nothing to the message from it", () => {
    expect(emailUrl(" hello@lilac.example ")).toBe("mailto:hello@lilac.example");
    expect([emailUrl("hello"), emailUrl("a@b.example?bcc=c@d.example"), emailUrl(null)]).toEqual([null, null, null]);
  });
  it("calls a contact by the first thing known of them", () => {
    const nobody = { name: null, role: null, phone: null, email: null };
    expect(contactName({ ...nobody, name: "Robin", role: "Florist" })).toBe("Robin");
    expect(contactName({ ...nobody, role: "On the day", phone: "06" })).toBe("On the day");
    expect(contactName({ ...nobody, email: "a@b.example" })).toBe("a@b.example");
    expect(contactName(nobody)).toBe("");
  });
});
