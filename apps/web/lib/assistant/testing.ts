import type { UnionClient } from "@union/shared";

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { code: string; message: string } | null };

/** Tables in memory behind the few supabase-js calls the assistant's tools
 *  make. For unit tests: access rules and triggers are tested against the
 *  real database (supabase/tests/database/assistant_access.test.sql,
 *  e2e/couple-assistant-saved.spec.ts). */
export function memoryClient(
  tables: Record<string, Row[]>,
  refuse: Record<string, { code: string; message: string }> = {},
  functions: Record<string, (args: Row) => unknown> = {},
) {
  let made = 0;
  const from = (table: string) => {
    const rows = (tables[table] ??= []);
    const filters: ((row: Row) => boolean)[] = [];
    let write: (() => Row[]) | null = null;
    let one = false;
    const shape = (row: Row): Row =>
      table === "guests"
        ? {
            ...row,
            rsvps: (tables.rsvps ?? []).find((r) => r.guest_id === row.id) ?? null,
            guest_group_members: (tables.guest_group_members ?? [])
              .filter((m) => m.guest_id === row.id)
              .map((m) => ({ guest_groups: (tables.guest_groups ?? []).find((g) => g.id === m.group_id) ?? null })),
          }
        : { ...row };
    const run = (): Result => {
      if (write && refuse[table]) return { data: null, error: refuse[table] };
      const found = (write ? write() : rows.filter((row) => filters.every((f) => f(row)))).map(shape);
      return { data: one ? (found[0] ?? null) : found, error: null };
    };
    const add = (input: Row | Row[]) =>
      [input].flat().map((row) => {
        const stored = { id: `new-${++made}`, created_at: "2027-01-01T00:00:00Z", ...row };
        rows.push(stored);
        return stored;
      });
    const query = {
      select: () => query,
      order: () => query,
      eq: (column: string, value: unknown) => (filters.push((r) => r[column] === value), query),
      in: (column: string, values: unknown[]) => (filters.push((r) => values.includes(r[column])), query),
      single: () => ((one = true), query),
      maybeSingle: () => ((one = true), query),
      insert: (input: Row | Row[]) => ((write = () => add(input)), query),
      update: (patch: Row) => ((write = () => rows.filter((r) => filters.every((f) => f(r))).map((r) => Object.assign(r, patch))), query),
      upsert: (input: Row, { onConflict = "id" }: { onConflict?: string } = {}) => {
        write = () => {
          const known = rows.find((r) => r[onConflict] === input[onConflict]);
          return known ? [Object.assign(known, input)] : add(input);
        };
        return query;
      },
      then: (done: (result: Result) => unknown) => Promise.resolve(run()).then(done),
    };
    return query;
  };
  const rpc = async (name: string, args: Row = {}) => ({ data: functions[name]?.(args) ?? tables[`rpc:${name}`] ?? null, error: null });
  return { from, rpc } as unknown as UnionClient;
}
