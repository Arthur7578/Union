// Tests of comment.mjs and from-comment.mjs: a QA run made in a Claude Code
// session must give /qa-keep exactly the files the report proposed.
// Run: node --test .github/qa/*.test.mjs (CI: test-discipline.yml).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

const COMMENT = path.join(import.meta.dirname, "comment.mjs");
const FROM = path.join(import.meta.dirname, "from-comment.mjs");

/** A QA output folder with a report and its proposed files; returns the comment. */
function render(findings, files, env = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "qa-"));
  const proposals = path.join(dir, "proposals");
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(proposals, file)), { recursive: true });
    writeFileSync(path.join(proposals, file), text);
  }
  writeFileSync(path.join(dir, "report.json"), JSON.stringify({ summary: "Résumé.", findings }));
  const run = spawnSync("node", [COMMENT, path.join(dir, "report.json"), proposals], { encoding: "utf8", env: { ...process.env, ...env } });
  assert.equal(run.status, 0, run.stderr);
  return { dir, comment: run.stdout };
}

function rebuild(comment) {
  const dir = mkdtempSync(path.join(tmpdir(), "qa-keep-"));
  writeFileSync(path.join(dir, "comment.md"), comment);
  const run = spawnSync("node", [FROM, path.join(dir, "comment.md"), path.join(dir, "out")], { encoding: "utf8" });
  return { status: run.status, out: run.stdout + run.stderr, proposals: path.join(dir, "out", "proposals") };
}

const SPEC = 'import { test } from "@playwright/test";\n\ntest("a double tap records one answer", async () => {\n  // ```` inside a comment is fine\n});\n';
const SQL = "begin;\nselect plan(1);\nselect ok(true);\nrollback;\n";
const findings = [
  { id: "Q1", kind: "bug", severity: "P1", what: "x", files: ["apps/web/e2e/guest-qa-q1-tap.spec.ts"], verified: "fails-now" },
  { id: "Q2", kind: "missing-test", severity: "P2", what: "y", files: ["supabase/tests/database/qa_q2_x.test.sql"], verified: "passes-now" },
  { id: "Q3", kind: "doubt", severity: "P3", what: "z", files: [], verified: "not-run" },
];
const files = { "apps/web/e2e/guest-qa-q1-tap.spec.ts": SPEC, "supabase/tests/database/qa_q2_x.test.sql": SQL };

test("a session comment gives back each proposed file byte for byte, and only the keepable findings", () => {
  const { comment } = render(findings, files, { QA_SOURCE: "session" });
  assert.match(comment, /^<!-- union-qa-adverse -->\n<!-- qa-source: session -->/);
  assert.match(comment, /\/qa-keep Q1 Q2`/);
  const r = rebuild(comment);
  assert.equal(r.status, 0, r.out);
  const report = JSON.parse(readFileSync(path.join(r.proposals, "report.json"), "utf8"));
  assert.deepEqual(report.findings, [
    { id: "Q1", files: ["apps/web/e2e/guest-qa-q1-tap.spec.ts"] },
    { id: "Q2", files: ["supabase/tests/database/qa_q2_x.test.sql"] },
  ]);
  for (const [file, text] of Object.entries(files)) assert.equal(readFileSync(path.join(r.proposals, file), "utf8"), text);
});

test("a workflow comment is unchanged in shape and is refused by from-comment", () => {
  const { comment } = render(findings, files);
  assert.doesNotMatch(comment, /qa-source|qa-files/);
  assert.match(comment, /retire puis remets le label `qa`/);
  assert.equal(rebuild(comment).status, 1);
});

test("a session comment that runs out of room offers to keep only the findings shown in full", () => {
  const big = "// filler\n".repeat(4_000); // ~40 KB each: the second does not fit
  const many = [
    { id: "Q1", kind: "missing-test", severity: "P2", what: "a", files: ["apps/web/e2e/qa-q1-a.spec.ts"], verified: "passes-now" },
    { id: "Q2", kind: "missing-test", severity: "P2", what: "b", files: ["apps/web/e2e/qa-q2-b.spec.ts"], verified: "passes-now" },
  ];
  const { comment } = render(many, { "apps/web/e2e/qa-q1-a.spec.ts": big, "apps/web/e2e/qa-q2-b.spec.ts": big }, { QA_SOURCE: "session" });
  assert.ok(comment.length < 65_536, `comment is ${comment.length} characters`);
  assert.match(comment, /\/qa-keep Q1`/);
  const r = rebuild(comment);
  assert.equal(r.status, 0, r.out);
  assert.ok(existsSync(path.join(r.proposals, "apps/web/e2e/qa-q1-a.spec.ts")));
  assert.ok(!existsSync(path.join(r.proposals, "apps/web/e2e/qa-q2-b.spec.ts")));
});

test("from-comment never writes outside its folder, whatever the index says", () => {
  const planted =
    "<!-- union-qa-adverse -->\n<!-- qa-source: session -->\n`../../evil.spec.ts`\n\n````ts\nboom\n````\n\n" +
    '<!-- qa-files {"Q1":["../../evil.spec.ts","/etc/x.spec.ts"]} -->\n';
  const r = rebuild(planted);
  assert.equal(r.status, 0, r.out);
  const report = JSON.parse(readFileSync(path.join(r.proposals, "report.json"), "utf8"));
  assert.deepEqual(report.findings, [{ id: "Q1", files: [] }]);
  assert.ok(!existsSync(path.join(r.proposals, "..", "..", "evil.spec.ts")));
});

test("a run that produced no report is marked, so a session knows the QA still has to be done", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "qa-"));
  writeFileSync(path.join(dir, "report.json"), JSON.stringify({ summary: "Le QA adverse n’a pas produit de rapport : credit balance too low", findings: [], failed: true }));
  const run = spawnSync("node", [COMMENT, path.join(dir, "report.json"), path.join(dir, "none")], { encoding: "utf8" });
  assert.match(run.stdout, /<!-- qa-failed -->/);
  assert.doesNotMatch(render(findings, files).comment, /qa-failed/);
});
