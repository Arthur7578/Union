import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoInvitation } from "../demoInvitation";

const loadInvitation = vi.hoisted(() => vi.fn());
vi.mock("../loadInvitation", () => ({ loadInvitation }));
vi.mock("@/lib/supabase", () => ({ getSupabase: () => ({}) }));

import { GET } from "./route";

const get = (token: string, query = "") =>
  GET(new Request(`http://union.test/guest/${token}/calendar.ics${query}`), { params: Promise.resolve({ token }) });

beforeEach(() => {
  loadInvitation.mockReset();
});

describe("the wedding's calendar file", () => {
  it("serves one event a phone opens itself", async () => {
    loadInvitation.mockResolvedValue({ invitation: demoInvitation() });
    const res = await get("tok", "?lang=fr");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = await res.text();
    expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(body).toContain("SUMMARY:Mariage de Margot & Arthur");
  });

  it("works on the demo link without the database, in the default language", async () => {
    const res = await get("demo", "?lang=xx");
    expect(res.status).toBe(200);
    expect(loadInvitation).not.toHaveBeenCalled();
  });

  it("is not found for an unknown link or a wedding with no date", async () => {
    loadInvitation.mockResolvedValue(null);
    expect((await get("nope")).status).toBe(404);
    const undated = demoInvitation();
    loadInvitation.mockResolvedValue({ invitation: { ...undated, wedding: { ...undated.wedding, first_day: null } } });
    expect((await get("tok")).status).toBe(404);
  });

  it("says it is unavailable when the invitation can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    loadInvitation.mockRejectedValue(new Error("down"));
    expect((await get("tok")).status).toBe(503);
  });
});
