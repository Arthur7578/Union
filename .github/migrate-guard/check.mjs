// Guard of the "Apply branch migrations" workflow (supabase-migrate.yml).
//
// Production runs main's code until a pull request is merged, but its
// migrations are applied to production BEFORE the merge, to test the preview
// (there is no test database). A migration that drops or renames something
// main's code still reads breaks production in between: on 2026-12-09,
// 20261209160000 dropped guest_page_moments.day_offset while main still
// ordered by it, and /guests/page-content and /guests/modules answered 400
// for about two hours.
//
// Two checks, both blocking; the workflow runs them and stops on either:
//
// 1. Word search (`check`). It lists what a migration drops or renames and
//    looks for it in the code of main that runs in production: a column or
//    a table as a whole word (a table also appears in select embeds), a
//    function only as `.rpc("name")`. Dropped types are skipped: the app
//    never names a Postgres type, only its values, through the generated
//    types. It catches a name written in a query string, like
//    `.order("day_offset")`, which TypeScript does not check; a short common
//    column name can give a false alarm.
//
// 2. Types (`--tsc`). The workflow applies the branch's change to
//    packages/shared/src/database.types.ts onto main's code and typechecks
//    it; this script keeps the errors in production code. Precise (no false
//    alarm), but blind to names in query strings and to a branch that did
//    not regenerate its types.
//
// What to do on a hit: split the change in two (add the new thing now, drop
// the old one in a later migration once the PR is merged and deployed), or
// rerun with allow_destructive if a breakage until the deploy is acceptable.
// Functions in the database that read a dropped name are not checked (#194).
//
// Usage:
//   node check.mjs <codeRef> <migration.sql>...   word search
//   node check.mjs --tsc <tsc-output-file>        typecheck errors
// Exit 0: nothing found. Exit 1: hits (printed). Exit 2: usage.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Code that runs in production and talks to the database. */
export const CODE_PATHS = ["apps/web", "packages/shared/src"];

/** Not production code: tests, browser tests, generated types. */
export const EXCLUDED = [
  ":(exclude,glob)**/*.test.*",
  ":(exclude,glob)**/*.spec.*",
  ":(exclude)apps/web/e2e",
  ":(exclude)apps/web/e2e-prod",
  ":(exclude)packages/shared/src/database.types.ts",
];

const IDENT = String.raw`(?:"[^"]+"|[a-z_][a-z0-9_$]*)`;
const QUALIFIED = String.raw`(?:${IDENT}\s*\.\s*)?(${IDENT})`;
const IF_EXISTS = String.raw`(?:if\s+exists\s+)?`;
const RELATION = String.raw`(?:table|view|materialized\s+view)`;

const clean = (name) => name.replace(/"/g, "").toLowerCase();
const kindOf = (word) => (/^(table|view|materialized)/i.test(word) ? "table" : word.toLowerCase());

/**
 * What a migration drops or renames away: [{ name, kind }], kind being
 * "column", "table" (tables and views) or "function". Types are left out.
 */
export function dropped(sql) {
  const text = sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    // Function bodies are code, not DDL of this migration.
    .replace(/\$([a-z_]*)\$[\s\S]*?\$\1\$/gi, " ");
  const found = new Map(); // "kind:name" -> { name, kind }
  const add = (kind, name) => found.set(`${kind}:${clean(name)}`, { name: clean(name), kind });
  const all = (pattern) => text.matchAll(new RegExp(pattern, "gi"));

  for (const m of all(String.raw`\bdrop\s+column\s+${IF_EXISTS}(${IDENT})`)) add("column", m[1]);
  for (const m of all(String.raw`\brename\s+column\s+(${IDENT})\s+to\b`)) add("column", m[1]);
  for (const m of all(String.raw`\bdrop\s+(${RELATION}|function)\s+${IF_EXISTS}${QUALIFIED}`)) {
    add(kindOf(m[1]), m[2]);
  }
  for (const m of all(
    String.raw`\balter\s+(${RELATION}|function)\s+${IF_EXISTS}${QUALIFIED}\s*(?:\([^)]*\))?\s*rename\s+to\b`,
  )) {
    add(kindOf(m[1]), m[2]);
  }
  // "drop table a, b" drops b too.
  for (const m of all(String.raw`\bdrop\s+(${RELATION})\s+${IF_EXISTS}([^;]+);`)) {
    for (const part of m[2].split(",").slice(1)) {
      const name = part.trim().split(/\s+/)[0].split(".").pop();
      if (/^"?[a-z_][a-z0-9_$]*"?$/i.test(name)) add("table", name);
    }
  }
  // Dropped then created again in the same migration (a function whose
  // signature changes, a table rebuilt): the name still exists afterwards.
  for (const m of all(
    String.raw`\bcreate\s+(?:or\s+replace\s+)?(${RELATION}|function)\s+(?:if\s+not\s+exists\s+)?${QUALIFIED}`,
  )) {
    found.delete(`${kindOf(m[1])}:${clean(m[2])}`);
  }
  for (const m of all(String.raw`\badd\s+column\s+(?:if\s+not\s+exists\s+)?(${IDENT})`)) {
    found.delete(`column:${clean(m[1])}`);
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind));
}

/** The names alone, for a quick look. */
export const droppedNames = (sql) => [...new Set(dropped(sql).map((d) => d.name))].sort();

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "path:line: text" for each line of codeRef's production code using it. */
export function usesOf({ name, kind }, codeRef, cwd = process.cwd()) {
  const match =
    kind === "function"
      ? ["-E", "-e", String.raw`\.rpc(<[^>]*>)?\(\s*["'\`]${escapeRe(name)}["'\`]`]
      : ["-w", "-F", "-e", name];
  try {
    const out = execFileSync(
      "git",
      ["grep", "-n", "-i", ...match, codeRef, "--", ...CODE_PATHS, ...EXCLUDED],
      { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return out
      .split("\n")
      .filter(Boolean)
      .map((l) => l.replace(`${codeRef}:`, ""));
  } catch (e) {
    if (e.status === 1) return []; // git grep: no match
    throw e;
  }
}

/** [{ file, name, kind, uses }] for everything dropped that main's code uses. */
export function check(codeRef, files, cwd = process.cwd()) {
  const hits = [];
  for (const file of files) {
    for (const d of dropped(readFileSync(file, "utf8"))) {
      const uses = usesOf(d, codeRef, cwd);
      if (uses.length) hits.push({ file, ...d, uses });
    }
  }
  return hits;
}

const isExcluded = (file) =>
  /\.(test|spec)\.[cm]?[jt]sx?$/.test(file) ||
  /(^|\/)e2e(-prod)?\//.test(file) ||
  /database\.types\.ts$/.test(file);

/** tsc error lines ("file(l,c): error TSxxxx: ...") in production code. */
export function tscErrors(output) {
  return output
    .split("\n")
    .map((l) => l.trim())
    .map((l) => [l, /^(\S.*?)\(\d+,\d+\): error TS\d+:/.exec(l)]) // paths hold "(app)"
    .filter(([, m]) => m && !isExcluded(m[1]))
    .map(([l]) => l);
}

const ADVICE =
  "Production runs main's code until the merge. Split the migration: add the new thing now, " +
  "drop the old one in a later migration after the merge; or rerun with allow_destructive " +
  "if a breakage until the deploy is acceptable.";

function main(args) {
  if (args[0] === "--tsc") {
    if (!args[1]) return 2;
    const errors = tscErrors(readFileSync(args[1], "utf8"));
    if (errors.length === 0) {
      console.log("Main's code typechecks with the branch's database types.");
      return 0;
    }
    console.log(
      `::error::Main's code does not typecheck with the branch's database types ` +
        `(${errors.length} error(s) in production code). ${ADVICE}`,
    );
    for (const e of errors.slice(0, 30)) console.log(`  ${e.length > 200 ? `${e.slice(0, 200)}…` : e}`);
    if (errors.length > 30) console.log(`  … ${errors.length - 30} more`);
    return 1;
  }
  const [codeRef, ...files] = args;
  if (!codeRef || files.length === 0) return 2;
  const hits = check(codeRef, files);
  for (const { file, name, kind, uses } of hits) {
    console.log(`::error file=${file}::Drops or renames the ${kind} "${name}", which the code on main still uses. ${ADVICE}`);
    for (const u of uses.slice(0, 10)) console.log(`  ${u}`);
    if (uses.length > 10) console.log(`  … ${uses.length - 10} more`);
  }
  if (hits.length === 0) console.log("No dropped or renamed name is used by main's code.");
  return hits.length ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = main(process.argv.slice(2));
  if (code === 2) {
    console.error(
      "Usage: node .github/migrate-guard/check.mjs <codeRef> <migration.sql>...\n" +
        "       node .github/migrate-guard/check.mjs --tsc <tsc-output-file>",
    );
  }
  process.exit(code);
}
