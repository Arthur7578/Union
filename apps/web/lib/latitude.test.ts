import { describe, expect, it } from "vitest";
import { parseLatitude, requestLatitude } from "@union/shared";

describe("parseLatitude", () => {
  it("accepts the three levels and nothing else", () => {
    expect(parseLatitude("ask")).toBe("ask");
    expect(parseLatitude("suggest")).toBe("suggest");
    expect(parseLatitude("auto")).toBe("auto");
    expect(parseLatitude("AUTO")).toBeNull();
    expect(parseLatitude("")).toBeNull();
    expect(parseLatitude(null)).toBeNull();
    expect(parseLatitude(["auto"])).toBeNull();
  });
});

describe("requestLatitude", () => {
  it("runs with the wedding's default when the request has no override", () => {
    expect(requestLatitude("suggest")).toEqual({
      level: "suggest",
      defaultLevel: "suggest",
      overridden: false,
    });
  });

  it("falls back to asking first when the wedding has no valid default", () => {
    expect(requestLatitude(null)).toEqual({ level: "ask", defaultLevel: "ask", overridden: false });
    expect(requestLatitude("bogus", "bogus")).toEqual({
      level: "ask",
      defaultLevel: "ask",
      overridden: false,
    });
  });

  it("uses the request's own level, and calls it an override only when it differs", () => {
    expect(requestLatitude("ask", "auto")).toEqual({
      level: "auto",
      defaultLevel: "ask",
      overridden: true,
    });
    expect(requestLatitude("auto", "auto").overridden).toBe(false);
  });
});
