/**
 * Reads a guest list the couple pasted (from Notes, WhatsApp or a
 * spreadsheet) or picked as a CSV file, into guests to add. Pure, so the
 * native app can reuse it if it restarts.
 *
 * Two shapes are understood:
 * - A list, one guest per line: a name, then an email and a phone in any
 *   order when there are some ("Léa Martin, lea@x.fr, 06 12 34 56 78").
 *   Bullets and numbering are dropped.
 * - A table whose first row names its columns (First name, Last name,
 *   Email, Phone, Group, in English or French).
 */

export type ImportedGuest = {
  /** 1-based line of the source, to point at it. */
  line: number;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  group: string | null;
};

export type SkippedLine = { line: number; text: string; reason: "noName" };

export type ParsedGuestList = { guests: ImportedGuest[]; skipped: SkippedLine[] };

type Column = "first" | "last" | "name" | "email" | "phone" | "group";

/** Header words, folded (lowercase, no accents, no spaces or punctuation). */
const HEADERS: Record<string, Column> = {
  firstname: "first",
  first: "first",
  prenom: "first",
  givenname: "first",
  lastname: "last",
  last: "last",
  surname: "last",
  familyname: "last",
  nom: "last",
  nomdefamille: "last",
  name: "name",
  fullname: "name",
  nomcomplet: "name",
  invite: "name",
  guest: "name",
  email: "email",
  mail: "email",
  emailaddress: "email",
  adresseemail: "email",
  courriel: "email",
  phone: "phone",
  telephone: "phone",
  tel: "phone",
  mobile: "phone",
  portable: "phone",
  phonenumber: "phone",
  group: "group",
  groupe: "group",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
}

function isPhone(s: string): boolean {
  return /^\+?[\d\s().\-/]+$/.test(s) && (s.match(/\d/g) ?? []).length >= 6;
}

/** Splits one line on the separator, honouring "quoted, cells" as CSV does. */
function splitCells(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"' && cur.trim() === "") {
      quoted = true;
      cur = "";
    } else if (ch === sep) {
      cells.push(cur);
      cur = "";
    } else cur += ch;
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

/** Tab when the text came from a spreadsheet, else whichever of ; and , the text uses more. */
function separatorOf(lines: string[]): string {
  if (lines.some((l) => l.includes("\t"))) return "\t";
  const count = (ch: string) => lines.reduce((n, l) => n + l.split(ch).length - 1, 0);
  return count(";") > count(",") ? ";" : ",";
}

function headerOf(cells: string[]): Column[] | null {
  const cols = cells.map((c) => HEADERS[fold(c)]);
  // A lone "Nom" column (no "Prénom") holds the whole name.
  if (!cols.includes("first") && !cols.includes("name")) {
    const i = cols.indexOf("last");
    if (i >= 0) cols[i] = "name";
  }
  const known = cols.filter(Boolean).length;
  // A header names a name column and has no email in it.
  const hasName = cols.includes("first") || cols.includes("name");
  if (!hasName || known < 1 || cells.some((c) => EMAIL.test(c))) return null;
  return cols as Column[];
}

function splitName(full: string): { first: string; last: string | null } {
  const parts = full.split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.length > 1 ? parts.slice(1).join(" ") : null };
}

function cleanLine(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^(?:[-*•·–—]\s*|\d{1,4}[.)]\s+)/, "")
    .trim();
}

export function parseGuestList(text: string): ParsedGuestList {
  const lines = text.split(/\r\n|\n|\r/).map((raw, i) => ({ line: i + 1, text: cleanLine(raw) }));
  const filled = lines.filter((l) => l.text.length > 0);
  const guests: ImportedGuest[] = [];
  const skipped: SkippedLine[] = [];
  if (filled.length === 0) return { guests, skipped };

  const sep = separatorOf(filled.map((l) => l.text));
  const header = headerOf(splitCells(filled[0].text, sep));
  const rows = header ? filled.slice(1) : filled;

  for (const row of rows) {
    const cells = splitCells(row.text, sep);
    let first = "";
    let last: string | null = null;
    let email: string | null = null;
    let phone: string | null = null;
    let group: string | null = null;

    if (header) {
      cells.forEach((value, i) => {
        if (!value) return;
        switch (header[i]) {
          case "first":
            first = value;
            break;
          case "last":
            last = value;
            break;
          case "name": {
            const n = splitName(value);
            first ||= n.first;
            last ??= n.last;
            break;
          }
          case "email":
            email = value;
            break;
          case "phone":
            phone = value;
            break;
          case "group":
            group = value;
            break;
        }
      });
    } else {
      const names: string[] = [];
      for (const value of cells) {
        if (!value) continue;
        if (!email && EMAIL.test(value)) email = value;
        else if (!phone && isPhone(value)) phone = value;
        else names.push(value);
      }
      // Two name cells read as first then last, as a spreadsheet's columns do.
      if (names.length >= 2 && !names[0].includes(" ")) {
        first = names[0];
        last = names[1];
      } else if (names.length > 0) {
        const n = splitName(names[0]);
        first = n.first;
        last = n.last;
      }
    }

    if (!first) {
      skipped.push({ line: row.line, text: row.text, reason: "noName" });
      continue;
    }
    guests.push({ line: row.line, first_name: first, last_name: last, email, phone, group });
  }
  return { guests, skipped };
}

type KnownGuest = { first_name: string; last_name?: string | null; email?: string | null };

function nameKey(g: KnownGuest): string {
  return `${fold(g.first_name)}|${fold(g.last_name ?? "")}`;
}

/**
 * Which imported guests look like someone already on the list (same email,
 * or same first and last name) or like an earlier line of the same import.
 * Returns their `line` numbers.
 */
export function likelyAlreadyListed(imported: readonly ImportedGuest[], existing: readonly KnownGuest[]): Set<number> {
  const emails = new Set(existing.map((g) => g.email?.trim().toLowerCase()).filter(Boolean) as string[]);
  const names = new Set(existing.map(nameKey));
  const dupes = new Set<number>();
  for (const g of imported) {
    const email = g.email?.trim().toLowerCase();
    const key = nameKey(g);
    if ((email && emails.has(email)) || names.has(key)) dupes.add(g.line);
    if (email) emails.add(email);
    names.add(key);
  }
  return dupes;
}
