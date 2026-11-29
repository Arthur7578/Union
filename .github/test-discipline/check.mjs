#!/usr/bin/env node
// Test discipline: the rules that keep the test bank in step with the product.
// Run by .github/workflows/test-discipline.yml on every PR; method in
// docs/testing/README.md.
//
//   node .github/test-discipline/check.mjs <base-sha> <head-sha>
//
// Environment (all optional):
//   LABELS    comma-separated PR labels (escape hatches: no-e2e, no-unit, no-db-test)
//   PR_BODY   PR description: an escape label needs a line `<label>: <reason>`
//   PR_TITLE  PR title: a title that says "fix" needs the bug label or a
//             line `not-bug: <reason>`
//   DRAFT     "true" for a draft PR
//
// A ready PR that changes behaviour also needs its test plan: lines
// `non-regression: …` and `guards: …` in the description, each naming test
// files, `guards` at least one the PR adds or changes (rule 9).
//
// Exit code 1 when a rule fails; every failure is printed as a GitHub error.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const [base, head] = process.argv.slice(2);
if (!base || !head) {
  console.error("usage: check.mjs <base-sha> <head-sha>");
  process.exit(2);
}
const labels = new Set((process.env.LABELS ?? "").split(",").map((l) => l.trim().toLowerCase()).filter(Boolean));
const body = process.env.PR_BODY ?? "";
const title = process.env.PR_TITLE ?? "";
const draft = process.env.DRAFT === "true";
const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const git = (...args) => execFileSync("git", args, { encoding: "utf8", cwd: root, maxBuffer: 64 * 1024 * 1024 });

let failed = false;
const error = (msg) => {
  failed = true;
  console.log(`::error::${msg.replace(/\n/g, "%0A")}`);
};
const notice = (msg) => console.log(`::notice::${msg.replace(/\n/g, "%0A")}`);

// ------------------------------------------------------------ the diff
// status per file (A added, M modified, D deleted, R renamed → new path)
const changes = git("diff", "--name-status", "-M", `${base}...${head}`)
  .split("\n")
  .filter(Boolean)
  .map((line) => {
    const [status, ...paths] = line.split("\t");
    return { status: status[0], file: paths[paths.length - 1] };
  });

/** Added lines of a file that are more than blank lines or comments. */
function substantiveAdditions(file) {
  const diff = git("diff", "-U0", `${base}...${head}`, "--", file);
  return diff
    .split("\n")
    .filter((l) => l.startsWith("+") && !l.startsWith("+++"))
    .map((l) => l.slice(1).trim())
    .filter((l) => l && !/^(\/\/|\/\*|\*|--|#)/.test(l));
}
const touched = (re) => changes.filter((c) => c.status !== "D" && re.test(c.file) && substantiveAdditions(c.file).length > 0);

/** The description's line "<key>: <reason>", if its reason has 10 characters or more. */
function reasonLine(key) {
  const line = body.split("\n").find((l) => l.toLowerCase().replace(/[`*]/g, "").trim().startsWith(`${key}:`));
  return line && line.split(":").slice(1).join(":").trim().length >= 10 ? line : undefined;
}

/** An escape label counts only with a reason in the PR description. */
function escaped(label, what) {
  if (!labels.has(label)) return false;
  const reason = reasonLine(label);
  if (!reason) {
    error(`The label ${label} is set but the PR description has no line "${label}: <reason>" (at least 10 characters) saying why this cannot change behaviour.`);
    return true;
  }
  notice(`${what}: allowed by the ${label} label (${reason.trim()}).`);
  return true;
}

const isTest = (f) => /\.(test|spec)\.(ts|tsx|mts)$/.test(f);
const list = (files) => files.map((c) => `  ${c.file}`).join("\n");

// ------------------------------------------------- rule 1: screens → e2e
const ui = touched(/^apps\/web\/(app|components)\/.*\.tsx$/).filter((c) => !isTest(c.file));
// A spec, not a helper under e2e/support: a helper change tests nothing alone.
const e2e = touched(/^apps\/web\/e2e\/.*\.spec\.ts$/);
if (ui.length && !e2e.length && !escaped("no-e2e", "Screens changed without a browser test")) {
  error(
    `This PR changes screens but adds no test code to a spec in apps/web/e2e (helpers, comments and blank lines do not count). ` +
      `Add or update the browser test of the flow it touches, or add the label no-e2e with a reason.\n${list(ui)}`,
  );
}

// ------------------------------------------ rule 2: logic → unit tests
// Pure logic: the shared package, the web app's lib, and non-component code
// under app/ (route handlers, server actions, helpers).
const logic = touched(/^(packages\/shared\/src\/.*\.ts|apps\/web\/lib\/.*\.tsx?|apps\/web\/app\/.*\.ts)$/).filter(
  (c) => !isTest(c.file) && !/(database\.types|\/index|\/supabase)\.ts$/.test(c.file) && !/\.d\.ts$/.test(c.file),
);
// Only apps/web's vitest runs in CI (the shared package's tests live in
// apps/web/lib): a test under apps/mobile or packages would not test this.
const unit = touched(/^apps\/web\/.*\.test\.(ts|tsx)$/);
if (logic.length && !unit.length && !escaped("no-unit", "Logic changed without a unit test")) {
  error(
    `This PR changes logic but adds no unit test code (*.test.ts / *.test.tsx under apps/web). ` +
      `Add a vitest test for the behaviour it changes, or add the label no-unit with a reason.\n${list(logic)}`,
  );
}

// -------------------------------------- rule 3: migration → pgTAP test
const migrations = changes.filter((c) => c.status === "A" && /^supabase\/migrations\/.*\.sql$/.test(c.file));
const pgtap = touched(/^supabase\/tests\/database\/.*\.sql$/);
if (migrations.length && !pgtap.length && !escaped("no-db-test", "Migration without a database test")) {
  error(
    `This PR adds a migration but no pgTAP test in supabase/tests/database (CLAUDE.md, "Database migrations"). ` +
      `Cover the allowed and the denied path.\n${list(migrations)}`,
  );
}

// ------------------------- rule 4: every screen is in the flow inventory
// Checked on the whole tree, not the diff: the inventory must stay complete.
const FLOWS = "docs/testing/flows.md";
const flowsText = existsSync(path.join(root, FLOWS)) ? readFileSync(path.join(root, FLOWS), "utf8") : "";
if (!flowsText) error(`${FLOWS} is missing: it lists every screen and the tests that cover it.`);

function walk(dir) {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
}
const routes = walk("apps/web/app")
  .filter((f) => /\/page\.tsx$/.test(f))
  .map((f) =>
    ("/" + path.dirname(path.relative("apps/web/app", f)))
      .split("/")
      .filter((seg) => !/^\(.*\)$/.test(seg) && seg !== ".")
      .join("/") || "/",
  )
  .map((r) => (r.startsWith("/") ? r : "/" + r));
if (flowsText) {
  const listed = new Set([...flowsText.matchAll(/^\|\s*`([^`]+)`/gm)].map((m) => m[1]));
  const missing = [...new Set(routes)].filter((r) => !listed.has(r)).sort();
  if (missing.length) {
    error(
      `These screens are not in ${FLOWS}. Add a row for each (its flows, the tests that cover them, or "not covered" with an issue):\n` +
        missing.map((r) => `  ${r}`).join("\n"),
    );
  }
  const gone = [...listed].filter((r) => r.startsWith("/") && !routes.includes(r));
  if (gone.length) error(`${FLOWS} lists screens that no longer exist:\n${gone.map((r) => `  ${r}`).join("\n")}`);
}

// ------------------- rule 5: files named in the test maps really exist
const specFiles = existsSync(path.join(root, "docs/specs"))
  ? readdirSync(path.join(root, "docs/specs"))
      .map((d) => `docs/specs/${d}/tests.md`)
      .filter((f) => existsSync(path.join(root, f)))
  : [];
const testMaps = [...specFiles, ...(flowsText ? [FLOWS] : [])];
const testPathRe = /`((?:apps|packages|supabase)\/[^`\s]+\.(?:test\.tsx?|spec\.ts|test\.sql))`/g;
for (const map of testMaps) {
  const text = readFileSync(path.join(root, map), "utf8");
  for (const [, file] of text.matchAll(testPathRe)) {
    if (!existsSync(path.join(root, file))) error(`${map} names ${file}, which does not exist.`);
  }
}

// --------- rule 6: test names quoted in a spec's tests.md really exist
// The table of a tests.md (lines starting with "|") quotes test names, often
// shortened with "…". Each quoted piece of 12 characters or more must appear
// in a test file. Quotes outside the table (design references) are free.
const testFiles = git("ls-files", "*.test.ts", "*.test.tsx", "*.spec.ts", "*.test.sql")
  .split("\n")
  .filter(Boolean);
const normalize = (s) => s.replace(/\\(['"`])/g, "$1").replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const corpus = normalize(testFiles.map((f) => readFileSync(path.join(root, f), "utf8")).join("\n"));
for (const map of specFiles) {
  const text = readFileSync(path.join(root, map), "utf8")
    .split("\n")
    .filter((l) => l.trimStart().startsWith("|"))
    .join("\n");
  const missing = [];
  for (const [, quoted] of text.matchAll(/"([^"\n]{12,})"/g)) {
    for (const piece of normalize(quoted).split("…").map((p) => p.trim())) {
      if (piece.length >= 12 && !corpus.includes(piece)) missing.push(piece);
    }
  }
  if (missing.length) {
    error(
      `${map} quotes tests that no test file contains (renamed or never written?):\n` +
        [...new Set(missing)].map((m) => `  "${m}"`).join("\n"),
    );
  }
}

// --------------------------------- rule 7: no squad prototype ships
if (!draft && git("ls-tree", "-r", "--name-only", head).split("\n").some((f) => f.startsWith("apps/web/public/squad-proto/"))) {
  error("Remove apps/web/public/squad-proto/ before marking the PR ready: prototypes must not ship.");
}

// -------------------- rule 8: a fix says whether it is a bug fix
// The `bug` label is what makes bug-repro.yml check that the new test fails
// on main's code. Nobody thought to set it (0 PRs out of 99 by 2026-11-29), so
// a title that says it fixes something has to choose: the label, or a reason
// why there is no bug to reproduce (a CI or build fix, say).
if (/^\s*(\[[^\]]*\]\s*)?(#\d+\s*)?(fix|fixes|fixed|bugfix|hotfix|corrige)\b/i.test(title) && !labels.has("bug")) {
  const reason = reasonLine("not-bug");
  if (reason) notice(`Titled as a fix without the bug label: ${reason.trim()}.`);
  else {
    error(
      `The PR title says it fixes something but the PR has no bug label. ` +
        `If it fixes a bug, add the label bug: CI then checks that the new test fails on main's code. ` +
        `Otherwise add a line "not-bug: <reason>" (at least 10 characters) to the PR description.`,
    );
  }
}

// ------------------- rule 9: a behaviour change states its test plan
// Two questions every PR that changes behaviour must answer, because nobody
// answered the second one unprompted (the owner had to ask each time):
// - non-regression: which tests prove that what worked on main still works;
// - guards: what this change relies on that a later PR could break, and which
//   test fails then (a future PR, not this one, is what it protects against).
// Either as two lines in the description, or as two sections of a spec's
// tests.md changed by the PR (the squad writes its plan there).
// Checked without an agent, since the agent QA does not always run (credits):
// each part must name test files that exist, and `guards` at least one test
// this PR adds or changes, so the plan cannot be prose alone.
const behaviour =
  (ui.length && !labels.has("no-e2e")) || (logic.length && !labels.has("no-unit")) || (migrations.length && !labels.has("no-db-test"));
if (!draft && behaviour) {
  const specPlans = touched(/^docs\/specs\/[^/]+\/tests\.md$/).map((c) => readFileSync(path.join(root, c.file), "utf8"));
  /** The text of the first `##`–`####` section whose heading matches, up to the next heading. */
  const section = (re) => {
    for (const t of specPlans) {
      const lines = t.split("\n");
      const i = lines.findIndex((l) => /^#{2,4}\s/.test(l) && re.test(l));
      if (i < 0) continue;
      const rest = lines.slice(i + 1);
      const next = rest.findIndex((l) => /^#{1,4}\s/.test(l));
      return (next < 0 ? rest : rest.slice(0, next)).join("\n");
    }
    return undefined;
  };
  const tracked = git("ls-tree", "-r", "--name-only", head).split("\n").filter(Boolean);
  const changedTests = new Set(
    changes.filter((c) => c.status !== "D" && substantiveAdditions(c.file).length > 0).map((c) => c.file),
  );
  /** Tracked test files a text names, by path or by a path suffix such as `guest-rsvp.spec.ts`. */
  const citedTests = (text) =>
    [...text.matchAll(/[\w.\/\[\]()-]*?[\w\[\]()-]+\.(?:(?:spec|test)\.(?:ts|tsx|mts)|test\.sql)\b/g)].flatMap(([name]) =>
      tracked.filter((f) => f === name || f.endsWith(`/${name.replace(/^\.?\//, "")}`)),
    );
  const HINT = {
    "non-regression": "the existing tests of the flows the diff touches, run before and after (name their files)",
    guards: "what this change relies on that a later PR could break, and the test this PR adds or changes that would then fail (name its file)",
  };
  const problems = [];
  for (const [key, re] of [
    ["non-regression", /non[- ]r[ée]gression/i],
    ["guards", /guards?|garde[- ]fous?/i],
  ]) {
    const line = reasonLine(key);
    const text = line ? line.split(":").slice(1).join(":") : section(re);
    if (text === undefined) {
      problems.push(`  ${key}: missing. ${HINT[key]}`);
      continue;
    }
    const cited = citedTests(text);
    if (!cited.length) problems.push(`  ${key}: names no existing test file. ${HINT[key]}`);
    else if (key === "guards" && !cited.some((f) => changedTests.has(f)))
      problems.push(`  guards: names no test this PR adds or changes (${[...new Set(cited)].join(", ")}). ${HINT.guards}`);
  }
  if (problems.length) {
    error(
      `This PR changes behaviour but its test plan is incomplete. In the description, lines "non-regression: …" and "guards: …" ` +
        `(or, for a squad PR, sections "## Non-régression" and "## Garde-fous" in docs/specs/<issue>/tests.md):\n` +
        problems.join("\n"),
    );
  }
}

if (!failed) console.log("Test discipline: all rules pass.");
process.exit(failed ? 1 : 0);
