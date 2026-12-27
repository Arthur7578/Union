import type { VendorContact } from "./budget";

/** A website as typed ("atelier.example"), as an address that is safe to open:
 *  a web page or nothing. */
export function websiteUrl(typed: string | null | undefined): string | null {
  const text = typed?.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    // "javascript:…" or "mailto:…" would read here as a host and a port, or a user.
    return url.hostname.includes(".") && !url.username ? url.href : null;
  } catch {
    return null;
  }
}

/** How a website reads: without what every address starts with. */
export const websiteName = (typed: string) => typed.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");

/** The link that calls a number written any way: "06 12.34" gives "tel:061234".
 *  Null when there is nothing to dial. */
export function phoneUrl(typed: string | null): string | null {
  // "+33 (0)6…" is how French numbers are written abroad: that 0 is not dialled.
  const text = (typed ?? "").trim().replace(/^((?:\+|00)[\d\s.-]+)\(0\)/, "$1");
  const digits = text.replace(/\D/g, "");
  return digits.length > 1 ? `tel:${text.startsWith("+") ? "+" : ""}${digits}` : null;
}

/** Loose on purpose: enough to write to, the mail app says the rest. */
export const isEmail = (typed: string) => /^[^\s@,;<>?&]+@[^\s@,;<>?&]+\.[^\s@,;<>?&]+$/.test(typed.trim());
export const emailUrl = (typed: string | null) => (typed && isEmail(typed) ? `mailto:${typed.trim()}` : null);

/** What a contact goes by: their name, else their role, else how to reach them. */
export const contactName = (contact: Pick<VendorContact, "name" | "role" | "phone" | "email">) =>
  contact.name ?? contact.role ?? contact.phone ?? contact.email ?? "";
