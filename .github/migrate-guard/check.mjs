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
// This script lists the names a migration drops or renames (tables, views,
// columns, functions, types) and looks for each one, as a whole word, in
// the code of `codeRef` (main) that runs in production. Any hit stops the
// run. What to do then: split the change in two (add the new thing now, drop
// the old one in a later migration once the PR is merged and deployed), or
// rerun with allow_destructive if a short breakage is acceptable.
//
// It is a word search, not a SQL parser: a short common name can give a
// false alarm (use allow_destructive), and SQL functions in the database
// that use a dropped name are not checked (Postgres refuses to drop a column
// a view depends on, but not one a plpgsql function reads).
//
// Usage: node .github/migrate-guard/check.mjs <codeRef> <migration.sql>...
// Exit 0: nothing main uses is dropped. Exit 1: hits (printed). Exit 2: usage.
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

/** Names a migration drops or renames away, without schema, lowercased. */
export function droppedNames(sql) {
  const text = sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    // Function bodies are code, not DDL of this migration.
    .replace(/\$([a-z_]*)\$[\s\S]*?\$\1\$/gi, " ");
  const patterns = [
    // drop column [if exists] x
    String.raw`\bdrop\s+column\s+${IF_EXISTS}(${IDENT})`,
    // drop table|view|materialized view|function|type [if exists] [s.]x
    String.raw`\bdrop\s+(?:table|view|materialized\s+view|function|type)\s+${IF_EXISTS}${QUALIFIED}`,
    // rename column x to y
    String.raw`\brename\s+column\s+(${IDENT})\s+to\b`,
    // alter table|view|function|type [if exists] [s.]x [(args)] rename to y
    String.raw`\balter\s+(?:table|view|materialized\s+view|function|type)\s+${IF_EXISTS}${QUALIFIED}\s*(?:\([^)]*\))?\s*rename\s+to\b`,
  ];
  const names = new Set();
  for (const p of patterns) {
    for (const m of text.matchAll(new RegExp(p, "gi"))) {
      names.add(m[1].replace(/"/g, "").toLowerCase());
    }
  }
  // "drop table a, b" drops b too.
  for (const m of text.matchAll(/\bdrop\s+(?:table|view|type)\s+(?:if\s+exists\s+)?([^;]+);/gi)) {
    for (const part of m[1].split(",").slice(1)) {
      const name = part.trim().split(/\s+/)[0].split(".").pop().replace(/"/g, "");
      if (/^[a-z_][a-z0-9_$]*$/i.test(name)) names.add(name.toLowerCase());
    }
  }
  // Dropped then created again in the same migration (a function whose
  // signature changes, a table rebuilt): the name still exists afterwards.
  const recreated = new RegExp(
    String.raw`\b(?:create\s+(?:or\s+replace\s+)?(?:table|view|materialized\s+view|function|type)\s+(?:if\s+not\s+exists\s+)?${QUALIFIED}|add\s+column\s+(?:if\s+not\s+exists\s+)?(${IDENT}))`,
    "gi",
  );
  for (const m of text.matchAll(recreated)) {
    names.delete((m[1] ?? m[2]).replace(/"/g, "").toLowerCase());
  }
  return [...names].sort();
}

/** "path:line: text" for each line of codeRef's production code naming `name`. */
export function usesOf(name, codeRef, cwd = process.cwd()) {
  try {
    const out = execFileSync(
      "git",
      ["grep", "-n", "-w", "-i", "-F", "-e", name, codeRef, "--", ...CODE_PATHS, ...EXCLUDED],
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

/** [{ file, name, uses }] for every dropped name main's code still uses. */
export function check(codeRef, files, cwd = process.cwd()) {
  const hits = [];
  for (const file of files) {
    for (const name of droppedNames(readFileSync(file, "utf8"))) {
      const uses = usesOf(name, codeRef, cwd);
      if (uses.length) hits.push({ file, name, uses });
    }
  }
  return hits;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [codeRef, ...files] = process.argv.slice(2);
  if (!codeRef || files.length === 0) {
    console.error("Usage: node .github/migrate-guard/check.mjs <codeRef> <migration.sql>...");
    process.exit(2);
  }
  const hits = check(codeRef, files);
  for (const { file, name, uses } of hits) {
    console.log(
      `::error file=${file}::Drops or renames "${name}", which the code on main still uses ` +
        `(production runs main's code until the merge). Split the migration: add the new ` +
        `thing now, drop "${name}" in a later migration after the merge; or rerun with ` +
        `allow_destructive if a breakage until the deploy is acceptable.`,
    );
    for (const u of uses.slice(0, 10)) console.log(`  ${u}`);
    if (uses.length > 10) console.log(`  … ${uses.length - 10} more`);
  }
  if (hits.length === 0) console.log("No dropped or renamed name is used by main's code.");
  process.exit(hits.length ? 1 : 0);
}
