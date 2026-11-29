// Tests of check.mjs on throwaway git repositories.
// Run: node --test .github/test-discipline/*.test.mjs (CI: test-discipline.yml).
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

const CHECK = path.join(import.meta.dirname, "check.mjs");

/** A repo with one screen listed in flows.md; `change` writes the PR's files. */
function prRepo(change, env = {}, baseExtra = () => {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "discipline-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const write = (file, text) => {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  };
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  write("apps/web/app/page.tsx", "export default function Page() { return null; }\n");
  write("apps/web/lib/logic.ts", "export const a = 1;\n");
  write("docs/testing/flows.md", "| Écran |\n|---|\n| `/` |\n");
  baseExtra(write);
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  const base = git("rev-parse", "HEAD").trim();
  change(write);
  git("add", "-A");
  git("commit", "-q", "-m", "pr");
  const run = spawnSync("node", [CHECK, base, "HEAD"], { cwd: dir, encoding: "utf8", env: { ...process.env, LABELS: "", PR_BODY: "", PR_TITLE: "", ...env } });
  return { status: run.status, out: run.stdout + run.stderr };
}

const screenChange = (write) => write("apps/web/app/page.tsx", "export default function Page() { return <p>hi</p>; }\n");
const logicChange = (write) => write("apps/web/lib/logic.ts", "export const a = 2;\n");
const PLAN = "non-regression: apps/web/e2e/guest-page.spec.ts and logic.test.ts stay green\nguards: guest-page.spec.ts, logic.test.ts pin what a later refactor could change\n";

test("a screen change with only a test helper changed fails: a helper is not a test", () => {
  const r = prRepo((write) => {
    screenChange(write);
    write("apps/web/e2e/support/seed.ts", "export const seed = 1;\n");
  });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /changes screens/);
});

test("a screen change with a changed browser spec passes", () => {
  const r = prRepo((write) => {
    screenChange(write);
    write("apps/web/e2e/guest-page.spec.ts", 'test("x", async () => {});\n');
  }, { PR_BODY: PLAN });
  assert.equal(r.status, 0, r.out);
});

test("a logic change with only a test no CI runner picks up fails (mobile app, shared package)", () => {
  for (const file of ["apps/mobile/src/thing.test.ts", "packages/shared/src/logic.test.ts"]) {
    const r = prRepo((write) => {
      logicChange(write);
      write(file, 'test("x", () => {});\n');
    });
    assert.equal(r.status, 1, `${file}\n${r.out}`);
    assert.match(r.out, /changes logic/);
  }
});

test("a logic change with a web unit test changed passes", () => {
  const r = prRepo((write) => {
    logicChange(write);
    write("apps/web/lib/logic.test.ts", 'test("x", () => {});\n');
  }, { PR_BODY: PLAN });
  assert.equal(r.status, 0, r.out);
});

const docChange = (write) => write("docs/note.md", "note\n");

test("a PR titled as a fix without the bug label or a not-bug line fails", () => {
  for (const PR_TITLE of ["Fix sign-in redirect", "fix(ci): migration workflow", "[squad] #12 Fixes the RSVP count", "Corrige le compteur"]) {
    const r = prRepo(docChange, { PR_TITLE });
    assert.equal(r.status, 1, `${PR_TITLE}\n${r.out}`);
    assert.match(r.out, /no bug label/);
  }
});

test("a PR titled as a fix passes with the bug label", () => {
  const r = prRepo(docChange, { PR_TITLE: "Fix sign-in redirect", LABELS: "squad,bug" });
  assert.equal(r.status, 0, r.out);
});

test("a PR titled as a fix passes with a not-bug line, not with a too short one", () => {
  const ok = prRepo(docChange, { PR_TITLE: "fix(ci): cache key", PR_BODY: "Why\n\nnot-bug: CI configuration only, no app behaviour\n" });
  assert.equal(ok.status, 0, ok.out);
  const short = prRepo(docChange, { PR_TITLE: "fix(ci): cache key", PR_BODY: "not-bug: ci\n" });
  assert.equal(short.status, 1, short.out);
});

test("a title that only contains fix further in is not a fix", () => {
  for (const PR_TITLE of ["Prefix the guest ids", "CI: split jobs, fix nothing", "Fixtures for the seating spec"]) {
    const r = prRepo(docChange, { PR_TITLE });
    assert.equal(r.status, 0, `${PR_TITLE}\n${r.out}`);
  }
});

const testedLogic = (write) => {
  logicChange(write);
  write("apps/web/lib/logic.test.ts", 'test("x", () => {});\n');
};

test("a ready PR that changes behaviour without its test plan fails, naming each missing line", () => {
  const none = prRepo(testedLogic);
  assert.equal(none.status, 1, none.out);
  assert.match(none.out, /non-regression: missing/);
  assert.match(none.out, /guards: missing/);
  const half = prRepo(testedLogic, { PR_BODY: "non-regression: logic.test.ts covers the new value\n" });
  assert.equal(half.status, 1, half.out);
  assert.match(half.out, /guards: missing/);
  assert.doesNotMatch(half.out, /non-regression: (missing|names)/);
});

test("a test plan in prose alone fails: each part must name test files", () => {
  const r = prRepo(testedLogic, { PR_BODY: "non-regression: the existing tests still pass\nguards: the new value is pinned by a test\n" });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /non-regression: names no existing test file/);
  assert.match(r.out, /guards: names no existing test file/);
  const ghost = prRepo(testedLogic, { PR_BODY: "non-regression: nowhere.spec.ts stays green\nguards: logic.test.ts pins the value\n" });
  assert.equal(ghost.status, 1, ghost.out);
  assert.match(ghost.out, /non-regression: names no existing test file/);
});

test("guards must name a test this PR adds or changes, not only an untouched one", () => {
  const r = prRepo(
    (write) => {
      write("apps/web/lib/old.test.ts", 'test("old", () => {});\n');
      testedLogic(write);
    },
    { PR_BODY: "non-regression: logic.test.ts stays green\nguards: apps/web/lib/old.test.ts already covers it\n" },
  );
  assert.equal(r.status, 0, r.out); // added by the PR: it counts
  // The same kind of test, but already on main and left untouched: it does not.
  const untouched = prRepo(testedLogic, { PR_BODY: "non-regression: logic.test.ts stays green\nguards: base.test.ts already covers it\n" }, (write) =>
    write("apps/web/lib/base.test.ts", 'test("base", () => {});\n'),
  );
  assert.equal(untouched.status, 1, untouched.out);
  assert.match(untouched.out, /guards: names no test this PR adds or changes \(apps\/web\/lib\/base\.test\.ts\)/);
});

test("the test plan is not asked of a draft, a doc-only PR or a change escaped as behaviour-free", () => {
  assert.equal(prRepo(testedLogic, { DRAFT: "true" }).status, 0);
  assert.equal(prRepo(docChange).status, 0);
  const escaped = prRepo(logicChange, { LABELS: "no-unit", PR_BODY: "no-unit: renames a local variable only\n" });
  assert.equal(escaped.status, 0, escaped.out);
});

test("a squad PR can state its test plan as sections of the spec's tests.md", () => {
  const plan = "# Tests\n\n## Non-régression\n\n`apps/web/lib/logic.test.ts` stays green\n\n## Garde-fous\n\n- logic.test.ts pins the value\n\n## Other\n\nnothing.spec.ts\n";
  const ok = prRepo((write) => {
    testedLogic(write);
    write("docs/specs/12/tests.md", plan);
  });
  assert.equal(ok.status, 0, ok.out);
  const half = prRepo((write) => {
    testedLogic(write);
    write("docs/specs/12/tests.md", "# Tests\n\n## Non-régression\n\nlogic.test.ts\n");
  });
  assert.equal(half.status, 1, half.out);
  assert.match(half.out, /guards: missing/);
});
