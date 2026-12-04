import { describe, expect, it } from "vitest";
import { cateringSummary, guestDiets, guestsCsv, type CsvLabels, type ExportGuest } from "@union/shared";

const g = (id: string, patch: Partial<ExportGuest> = {}): ExportGuest => ({ id, first_name: id, ...patch });

const guests: ExportGuest[] = [
  g("Lea", { last_name: "Martin", age_years: 34, rsvps: { status: "attending" } }),
  g("Tom", { age_years: 7, rsvps: { status: "attending" } }),
  g("Ana", { rsvps: { status: "attending", dietary_notes: "Vegan" } }),
  g("Sam", { rsvps: { status: "maybe" } }),
  g("Hugo", { rsvps: { status: "declined", dietary_notes: "Nuts" } }),
  g("Ines"),
];

describe("guestDiets", () => {
  it("takes the RSVP's dietary answer, else the note saved before the form asked it", () => {
    const answers = new Map([
      ["Lea", { "union-rsvp-dietary": "No gluten" }],
      ["Ana", { "union-rsvp-dietary": "   " }],
    ]);
    const diets = guestDiets(guests, answers);
    expect(diets.get("Lea")).toBe("No gluten");
    // A blank answer falls back to the older note.
    expect(diets.get("Ana")).toBe("Vegan");
    expect(diets.has("Tom")).toBe(false);
  });

  it("prefers the form's answer over the older note when both exist", () => {
    const diets = guestDiets([g("Ana", { rsvps: { status: "attending", dietary_notes: "Vegan" } })], new Map([["Ana", { "union-rsvp-dietary": "Vegetarian" }]]));
    expect(diets.get("Ana")).toBe("Vegetarian");
  });
});

describe("cateringSummary", () => {
  const diets = new Map([
    ["Lea", "No gluten"],
    ["Ana", "Vegan"],
    ["Sam", "Halal"],
    ["Hugo", "Nuts"],
  ]);
  const s = cateringSummary(guests, diets);

  it("counts who is coming, who might, and the children among them", () => {
    expect(s.coming).toBe(3);
    expect(s.maybe).toBe(1);
    expect(s.childrenComing).toBe(1);
    // Ana has no age on file: the children count can't tell.
    expect(s.comingAgeUnknown).toBe(1);
  });

  it("lists the dietary needs of coming then unsure guests, never of those who can't come", () => {
    expect(s.diets.map((d) => [d.name, d.reply])).toEqual([
      ["Ana", "attending"],
      ["Lea Martin", "attending"],
      ["Sam", "maybe"],
    ]);
  });

  it("counts a child exactly at the limit as an adult", () => {
    expect(cateringSummary([g("Max", { age_years: 18, rsvps: { status: "attending" } })], new Map()).childrenComing).toBe(0);
    expect(cateringSummary([g("Max", { age_years: 17, rsvps: { status: "attending" } })], new Map()).childrenComing).toBe(1);
  });
});

describe("guestsCsv", () => {
  const labels: CsvLabels = {
    firstName: "First name",
    lastName: "Last name",
    email: "Email",
    phone: "Phone",
    groups: "Groups",
    role: "Role",
    reply: "Reply",
    age: "Age",
    table: "Table",
    diet: "Dietary needs",
    replies: { attending: "Coming", maybe: "Maybe", declined: "Can't come", pending: "Waiting" },
  };
  const rows = (csv: string) => csv.replace(/^\uFEFF/, "").trimEnd().split("\r\n");

  it("writes a header and one row per guest, with the reply in words, the table and the diet", () => {
    const csv = guestsCsv(
      [g("Lea", { last_name: "Martin", guest_group: "Family", groups: [{ name: "Climbing" }], seating_table_id: "t1", age_years: 34, rsvps: { status: "attending" } }), g("Ines")],
      { labels, diets: new Map([["Lea", "No gluten"]]), tableNames: new Map([["t1", "Table 1"]]), separator: "," },
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(rows(csv)).toEqual([
      "First name,Last name,Email,Phone,Groups,Role,Reply,Age,Table,Dietary needs",
      'Lea,Martin,,,"Family, Climbing",,Coming,34,Table 1,No gluten',
      "Ines,,,,,,Waiting,,,",
    ]);
  });

  it("uses the semicolon French spreadsheets expect, quoting only what needs it", () => {
    const csv = guestsCsv([g("Lea", { last_name: "Martin, Jr" })], { labels, diets: new Map(), tableNames: new Map(), separator: ";" });
    expect(rows(csv)[1]).toBe("Lea;Martin, Jr;;;;;Waiting;;;");
  });

  it("quotes quotes and line breaks", () => {
    const csv = guestsCsv([g("Lea")], { labels, diets: new Map([["Lea", 'Says "no fish"\nand no nuts']]), tableNames: new Map(), separator: "," });
    expect(csv).toContain('"Says ""no fish""\nand no nuts"');
  });

  it("never lets a cell run as a formula when the file is opened", () => {
    const csv = guestsCsv([g("=HYPERLINK(\"x\")", { last_name: "+33 6", email: "@me" })], { labels, diets: new Map(), tableNames: new Map(), separator: "," });
    const row = rows(csv)[1];
    expect(row.startsWith(`"'=HYPERLINK(""x"")"`)).toBe(true);
    expect(row).toContain(",'+33 6,'@me,");
  });
});
