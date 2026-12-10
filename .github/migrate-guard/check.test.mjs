// Tests of check.mjs. Run: node --test .github/migrate-guard/*.test.mjs
// (CI: test-discipline.yml, step "Test the rules themselves").
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { droppedNames } from "./check.mjs";

const CHECK = path.join(import.meta.dirname, "check.mjs");

test("finds dropped and renamed tables, columns, views, functions and types", () => {
  const sql = `
    alter table public.guest_page_moments drop column if exists day_offset;
    alter table public.weddings
      drop column if exists event_end_date,
      drop column event_date;
    drop table if exists public.old_notes, legacy_rows;
    drop view public.guest_summary;
    drop function if exists public.get_thing(uuid);
    drop type "public"."Guest_Kind";
    alter table public.guests rename column nick to nickname;
    alter table public.plans rename to schedules;
  `;
  assert.deepEqual(droppedNames(sql), [
    "day_offset",
    "event_date",
    "event_end_date",
    "get_thing",
    "guest_kind",
    "guest_summary",
    "legacy_rows",
    "nick",
    "old_notes",
    "plans",
  ]);
});

test("ignores additions, comments, function bodies and names created again", () => {
  const sql = `
    -- drop column in_a_comment
    /* drop table in_a_block_comment; */
    alter table public.guests add column age_years int;
    create or replace function public.f() returns void language plpgsql as $$
    begin execute 'alter table t drop column in_a_body'; end $$;
    drop function if exists public.submit_rsvp(uuid, text);
    create function public.submit_rsvp(p_token text) returns void language sql as $f$ select 1 $f$;
    alter table public.guests alter column guest_join_auth_mode drop default;
  `;
  assert.deepEqual(droppedNames(sql), []);
});

/** A repo whose main reads `day_offset`, plus a migration that drops it. */
function repo(appCode) {
  const dir = mkdtempSync(path.join(tmpdir(), "migrate-guard-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  const write = (file, text) => {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  };
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  for (const [file, text] of Object.entries(appCode)) write(file, text);
  git("add", "-A");
  git("commit", "-q", "-m", "main");
  write("m.sql", "alter table public.guest_page_moments drop column day_offset;\n");
  return dir;
}

const run = (dir) => spawnSync("node", [CHECK, "main", "m.sql"], { cwd: dir, encoding: "utf8" });

test("fails when main's code still reads a dropped column, and names the line", () => {
  const dir = repo({ "apps/web/lib/data.ts": 'q.order("day_offset");\n' });
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /::error file=m\.sql::Drops or renames "day_offset"/);
  assert.match(r.stdout, /apps\/web\/lib\/data\.ts:1:/);
});

test("passes when only tests, browser tests and generated types name it", () => {
  const dir = repo({
    "apps/web/lib/data.test.ts": "day_offset\n",
    "apps/web/e2e/guest.spec.ts": "day_offset\n",
    "apps/web/e2e-prod/x.ts": "day_offset\n",
    "packages/shared/src/database.types.ts": "day_offset: number\n",
    "apps/web/lib/data.ts": "day_offsets_are_gone\n",
  });
  const r = run(dir);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("exits 2 without a migration", () => {
  const r = spawnSync("node", [CHECK, "main"], { encoding: "utf8" });
  assert.equal(r.status, 2);
});
