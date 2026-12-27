import type { Row } from "./fakeSupabase";

/** A day `offset` days from today, as the browser counts it: "YYYY-MM-DD". */
export function day(offset: number): string {
  const at = new Date();
  at.setDate(at.getDate() + offset);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

export const task = (id: string, title: string, extra: Row = {}): Row => ({
  id, wedding_id: "wedding-1", title, due_on: null, owner_name: null, status: "todo", priority: "normal",
  category: null, note: null, created_at: "2026-12-01T10:00:00Z", ...extra,
});
