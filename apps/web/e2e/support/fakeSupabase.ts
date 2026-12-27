import type { BrowserContext, Route } from "@playwright/test";

/**
 * A small in-memory stand-in for the parts of Supabase the organiser pages
 * use, served to the browser through Playwright's network interception. Reads
 * and writes go through the same tables, so a change the page makes (seating
 * a guest, creating a group) is really applied and read back, which is what
 * lets a spec check behaviour rather than only first paint.
 *
 * It speaks just enough PostgREST: `eq` / `neq` / `in` / `is` filters,
 * `order`, `limit`, single-object responses, the two embedded selects the
 * app uses on `guests`, and the computed `first_day` / `last_day` of a wedding
 * (from its programme, like public.first_day / last_day). It is not Supabase: row-level security, constraints
 * and RPCs are out of scope (RPCs are recorded and answered with null, or
 * with what a spec put in `rpcResults`). Real database behaviour stays
 * covered by `supabase/tests/database`.
 *
 * Requests it does not understand are recorded in `unhandled` and answered
 * with a 404, so a spec can fail loudly instead of silently showing an empty
 * page.
 */

export type Row = Record<string, unknown> & { id?: string };
export type Tables = Record<string, Row[]>;

export type FakeSupabase = {
  tables: Tables;
  /** `METHOD /path` of every request the fake could not answer. */
  unhandled: string[];
  /** Names of the RPCs called, in order. */
  rpcCalls: string[];
  /** What an RPC answers, by name, when a spec needs more than null
   *  (e.g. `list_collaborators`). The function's logic is not modelled. */
  rpcResults: Record<string, unknown>;
  /** For an RPC whose effect a spec needs: gets its arguments, changes
   *  `tables`, and returns the answer (throw {@link RpcError} to fail). Comes before `rpcResults`. */
  rpcHandlers: Record<string, (args: Record<string, unknown>) => unknown>;
  /** For a sign-in address beyond the session itself, by `METHOD /path` after
   *  /auth/v1: gets the request's body and address (throw {@link RpcError} to fail). */
  authHandlers: Record<string, (body: Record<string, unknown>, url: URL) => unknown>;
};

/** Thrown by an `rpcHandlers` entry to answer with an error. */
export class RpcError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
  "access-control-expose-headers": "*",
};

const b64url = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** A JWT-shaped token. supabase-js reads its expiry client-side; nothing
 *  verifies the signature because the fake is the only server. */
function fakeJwt(userId: string, exp: number): string {
  return [
    b64url({ alg: "HS256", typ: "JWT" }),
    b64url({ sub: userId, role: "authenticated", aud: "authenticated", exp }),
    "signature",
  ].join(".");
}

export function fakeUser(id: string, email: string) {
  return {
    id,
    aud: "authenticated",
    role: "authenticated",
    email,
    app_metadata: { provider: "email" },
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
}

function makeSession(user: ReturnType<typeof fakeUser>) {
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24;
  return {
    access_token: fakeJwt(user.id, expiresAt),
    refresh_token: "fake-refresh-token",
    token_type: "bearer",
    expires_in: 60 * 60 * 24,
    expires_at: expiresAt,
    user,
  };
}

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  return a < b ? -1 : 1;
}

function matches(row: Row, column: string, expr: string): boolean {
  const value = row[column];
  const dot = expr.indexOf(".");
  const op = expr.slice(0, dot);
  const arg = expr.slice(dot + 1);
  switch (op) {
    case "eq":
      return String(value) === arg;
    case "neq":
      return String(value) !== arg;
    case "is":
      return arg === "null" ? value === null || value === undefined : String(value) === arg;
    case "in":
      return arg
        .replace(/^\(|\)$/g, "")
        .split(",")
        .map((v) => v.replace(/^"|"$/g, ""))
        .includes(String(value));
    default:
      throw new Error(`unsupported filter ${column}=${expr}`);
  }
}

const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function applyQuery(rows: Row[], params: URLSearchParams): Row[] {
  let out = rows.filter((row) =>
    [...params.entries()]
      .filter(([key]) => !RESERVED.has(key))
      .every(([column, expr]) => matches(row, column, expr)),
  );
  const order = params.get("order");
  if (order) {
    const keys = order.split(",").map((part) => {
      const [column, dir] = part.split(".");
      return { column, sign: dir === "desc" ? -1 : 1 };
    });
    out = [...out].sort((a, b) => {
      for (const { column, sign } of keys) {
        const c = compare(a[column], b[column]);
        if (c !== 0) return c * sign;
      }
      return 0;
    });
  }
  const limit = params.get("limit");
  return limit ? out.slice(0, Number(limit)) : out;
}

/** The two embeds the app asks `guests` for, and a wedding's computed dates. */
function embed(tables: Tables, table: string, select: string | null, row: Row): Row {
  if (table === "weddings" && select && /\bfirst_day\b/.test(select)) {
    const days = (tables.guest_page_moments ?? [])
      // Like the database: only the moments guests see set the dates.
      .filter((m) => m.wedding_id === row.id && (m.visibility ?? "guests") === "guests")
      .map((m) => m.day as string)
      .sort();
    return { ...row, first_day: days[0] ?? null, last_day: days[days.length - 1] ?? null };
  }
  if (table !== "guests" || !select) return row;
  const result: Row = { ...row };
  if (select.includes("rsvps(")) {
    result.rsvps = (tables.rsvps ?? []).filter((r) => r.guest_id === row.id);
  }
  if (select.includes("guest_group_members(")) {
    result.guest_group_members = (tables.guest_group_members ?? [])
      .filter((m) => m.guest_id === row.id)
      .map((m) => ({
        guest_groups:
          (tables.guest_groups ?? []).find((g) => g.id === m.group_id) ?? null,
      }));
  }
  return result;
}

/** A line written with a new theme creates it, one spelt otherwise takes the
 *  known name (the budget_lines_category trigger). */
function nameThemes(tables: Tables, lines: Row[]) {
  const themes = (tables.budget_categories ??= []);
  for (const line of lines) {
    if (typeof line.category !== "string") continue;
    const typed = line.category.trim();
    const known = themes.find((c) => (c.name as string).toLowerCase() === typed.toLowerCase());
    line.category = known?.name ?? typed;
    if (!known) themes.push({ wedding_id: line.wedding_id, name: typed, planned_amount: null, complete: false, created_at: new Date().toISOString() });
  }
}

/** Cascades the app relies on the database for. */
function cascadeDelete(tables: Tables, table: string, removed: Row[]) {
  const ids = new Set(removed.map((r) => r.id));
  const dropWhere = (name: string, column: string) => {
    tables[name] = (tables[name] ?? []).filter((r) => !ids.has(r[column] as string));
  };
  if (table === "guests") {
    dropWhere("rsvps", "guest_id");
    dropWhere("guest_group_members", "guest_id");
  }
  if (table === "wedding_collaborators") {
    for (const w of tables.weddings ?? []) {
      if (ids.has(w.partner_collaborator_id as string)) w.partner_collaborator_id = null;
    }
  }
  if (table === "guest_groups") dropWhere("guest_group_members", "group_id");
  if (table === "budget_suppliers") {
    const gone = (tables.budget_quotes ?? []).filter((q) => ids.has(q.supplier_id as string));
    dropWhere("budget_quotes", "supplier_id");
    dropWhere("budget_payments", "supplier_id");
    dropWhere("budget_supplier_contacts", "supplier_id");
    cascadeDelete(tables, "budget_quotes", gone);
  }
  if (table === "budget_categories") {
    const names = new Set(removed.map((r) => r.name));
    for (const l of tables.budget_lines ?? []) if (names.has(l.category)) l.category = null;
  }
  if (table === "budget_lines") {
    dropWhere("budget_line_moments", "line_id");
    // What was paid for it stays.
    for (const p of tables.budget_payments ?? []) if (ids.has(p.line_id as string)) p.line_id = null;
  }
  if (table === "budget_quotes") {
    dropWhere("budget_quote_lines", "quote_id");
    for (const p of tables.budget_payments ?? []) if (ids.has(p.quote_id as string)) p.quote_id = null;
  }
  if (table === "budget_lines") {
    const covered = new Set((tables.budget_quote_lines ?? []).filter((l) => ids.has(l.line_id as string)).map((l) => l.quote_id));
    dropWhere("budget_quote_lines", "line_id");
    const left = new Set((tables.budget_quote_lines ?? []).map((l) => l.quote_id));
    tables.budget_quotes = (tables.budget_quotes ?? []).filter((q) => !covered.has(q.id as string) || left.has(q.id as string));
    for (const q of tables.budget_quotes) if (covered.has(q.id as string)) q.to_confirm = true;
  }
  if (table === "guest_page_moments") {
    dropWhere("moment_steps", "moment_id");
    dropWhere("moment_steps", "step_id");
  }
  if (table === "budget_suppliers") {
    for (const m of tables.guest_page_moments ?? []) {
      if (ids.has(m.supplier_id as string)) m.supplier_id = null;
    }
  }
  if (table === "room_blocks") {
    for (const g of [...(tables.guests ?? []), ...(tables.couple_stays ?? [])]) {
      if (ids.has(g.room_block_id as string)) Object.assign(g, { room_block_id: null, stay_room_id: null, stay_bed_id: null });
    }
    const gone = (tables.stay_rooms ?? []).filter((r) => ids.has(r.room_block_id as string));
    dropWhere("stay_rooms", "room_block_id");
    cascadeDelete(tables, "stay_rooms", gone);
  }
  if (table === "stay_rooms") {
    dropWhere("stay_beds", "room_id");
    for (const g of [...(tables.guests ?? []), ...(tables.couple_stays ?? [])]) {
      if (ids.has(g.stay_room_id as string)) Object.assign(g, { stay_room_id: null, stay_bed_id: null });
    }
  }
  if (table === "seating_tables") {
    for (const g of tables.guests ?? []) {
      if (ids.has(g.seating_table_id as string)) g.seating_table_id = null;
    }
  }
}

/** The trigger the timeline relies on (_moment_time_changed): a step that
 *  moves flags its actions, an action that moves is no longer flagged. The
 *  real one is tested in supabase/tests/database/moment_steps.test.sql. */
function momentMoved(tables: Tables, was: Row, now: Row) {
  const time = (v: unknown) => (typeof v === "string" ? v.slice(0, 5) : null);
  const moved = was.day !== now.day || time(was.starts_at) !== time(now.starts_at) || (was.day_part ?? null) !== (now.day_part ?? null);
  const ended = was.duration_minutes != null && was.duration_minutes !== now.duration_minutes;
  for (const link of tables.moment_steps ?? []) {
    if ((moved || ended) && link.step_id === now.id) link.to_review = true;
    if (moved && link.moment_id === now.id) link.to_review = false;
  }
}

export async function installFakeSupabase(
  context: BrowserContext,
  options: {
    tables: Tables;
    user: ReturnType<typeof fakeUser>;
    /** The Supabase URL the app was built with (`e2eEnv().url`). Requests to
     *  it are answered here instead of reaching whatever runs behind it. */
    url: string;
  },
): Promise<FakeSupabase> {
  const origin = new URL(options.url).origin;
  // supabase-js keeps the session under `sb-<first label of the host>-auth-token`.
  const storageKey = `sb-${new URL(options.url).hostname.split(".")[0]}-auth-token`;
  const fake: FakeSupabase = {
    tables: structuredClone(options.tables),
    unhandled: [],
    rpcCalls: [],
    rpcResults: {},
    rpcHandlers: {},
    authHandlers: {},
  };
  const session = makeSession(options.user);

  // The signed-in session, in the place supabase-js persists it.
  await context.addInitScript(
    ([key, value]) => {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Storage unavailable: the page will just redirect to sign-in.
      }
    },
    [storageKey, JSON.stringify(session)] as const,
  );

  const json = (route: Route, status: number, body: unknown, extra = {}) =>
    route.fulfill({
      status,
      headers: { ...CORS, "content-type": "application/json", ...extra },
      body: body === undefined ? "" : JSON.stringify(body),
    });

  await context.route(`${origin}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (method === "OPTIONS") {
      return route.fulfill({ status: 204, headers: CORS });
    }

    if (url.pathname.startsWith("/auth/v1/")) {
      const handler = fake.authHandlers[`${method} ${url.pathname.slice("/auth/v1".length)}`];
      if (handler) {
        try {
          return json(route, 200, handler(request.postDataJSON() ?? {}, url) ?? {});
        } catch (error) {
          if (!(error instanceof RpcError)) throw error;
          return json(route, error.status, { code: error.code, message: error.message });
        }
      }
      if (url.pathname.endsWith("/user")) return json(route, 200, options.user);
      if (url.pathname.endsWith("/token")) return json(route, 200, session);
      if (url.pathname.endsWith("/logout")) return json(route, 204, undefined);
      fake.unhandled.push(`${method} ${url.pathname}`);
      return json(route, 404, { message: "not handled by fake" });
    }

    const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/(.+)$/);
    if (rpc) {
      fake.rpcCalls.push(rpc[1]);
      const handler = fake.rpcHandlers[rpc[1]];
      if (!handler) return json(route, 200, fake.rpcResults[rpc[1]] ?? null);
      try {
        return json(route, 200, handler(request.postDataJSON() ?? {}) ?? null);
      } catch (error) {
        if (!(error instanceof RpcError)) throw error;
        return json(route, error.status, { code: error.code, message: error.message, details: null, hint: null });
      }
    }

    const rest = url.pathname.match(/^\/rest\/v1\/([^/]+)$/);
    if (!rest) {
      fake.unhandled.push(`${method} ${url.pathname}`);
      return json(route, 404, { message: "not handled by fake" });
    }

    const table = rest[1];
    const rows = (fake.tables[table] ??= []);
    const select = url.searchParams.get("select");
    const wantsObject = (request.headers()["accept"] ?? "").includes(
      "application/vnd.pgrst.object+json",
    );
    const wantsBody = (request.headers()["prefer"] ?? "").includes("return=representation");

    const respond = (result: Row[]) => {
      const shaped = result.map((r) => embed(fake.tables, table, select, r));
      if (wantsObject) {
        if (shaped.length !== 1) {
          return json(route, 406, {
            code: "PGRST116",
            message: "JSON object requested, multiple (or no) rows returned",
            details: `The result contains ${shaped.length} rows`,
          });
        }
        return json(route, method === "POST" ? 201 : 200, shaped[0]);
      }
      return json(route, method === "POST" ? 201 : 200, shaped);
    };

    try {
      if (method === "GET" || method === "HEAD") {
        return respond(applyQuery(rows, url.searchParams));
      }

      if (method === "POST") {
        const body = request.postDataJSON() as Row | Row[];
        // An upsert updates the rows that already have the same key: the one
        // named by on_conflict, or the primary key.
        const upsertKey = (request.headers()["prefer"] ?? "").includes("merge-duplicates")
          ? (url.searchParams.get("on_conflict") ?? "id")
          : null;
        let created = 0;
        const written = (Array.isArray(body) ? body : [body]).map((input) => {
          const keys = upsertKey?.split(",") ?? [];
          const existing =
            keys.length && keys.every((k) => input[k] !== undefined) ? rows.find((r) => keys.every((k) => r[k] === input[k])) : undefined;
          if (existing) return Object.assign(existing, input);
          const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...input };
          rows.push(row);
          created += 1;
          return row;
        });
        if (table === "budget_lines") nameThemes(fake.tables, written);
        return wantsBody || select ? respond(written) : route.fulfill({ status: created ? 201 : 200, headers: CORS });
      }

      if (method === "PATCH") {
        const patch = request.postDataJSON() as Row;
        const targets = applyQuery(rows, url.searchParams);
        for (const row of targets) {
          const was = { ...row };
          Object.assign(row, patch);
          if (table === "guest_page_moments") momentMoved(fake.tables, was, row);
        }
        if (table === "budget_lines") nameThemes(fake.tables, targets);
        return wantsBody || select ? respond(targets) : route.fulfill({ status: 204, headers: CORS });
      }

      if (method === "DELETE") {
        const targets = new Set(applyQuery(rows, url.searchParams));
        const removed = rows.filter((r) => targets.has(r));
        fake.tables[table] = rows.filter((r) => !targets.has(r));
        cascadeDelete(fake.tables, table, removed);
        return wantsBody || select ? respond(removed) : route.fulfill({ status: 204, headers: CORS });
      }
    } catch (error) {
      fake.unhandled.push(`${method} ${url.pathname}${url.search} (${String(error)})`);
      return json(route, 400, { message: String(error) });
    }

    fake.unhandled.push(`${method} ${url.pathname}`);
    return json(route, 404, { message: "not handled by fake" });
  });

  return fake;
}
