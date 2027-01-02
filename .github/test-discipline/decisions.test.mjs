import assert from "node:assert/strict";
import { test } from "node:test";
import { readDecisions, silentChanges, testCode } from "./decisions.mjs";

const row = (id, text, tests) => `| ${id} | ${text} | Arthur | why | ${tests} |`;
const doc = ["| Nº | Décision | Par | Pourquoi | Tests |", "| --- | --- | --- | --- | --- |", row("P1", "Name", ""), row("P2", "No hour", '`a.spec.ts` "no hour", "nor here"')].join("\n");
const spec = (hour) => `test("no hour is shown", async () => {\n  // a note\n  expect(hours).toBe(${hour});\n});\n\ntest("nor here", () => {\n  ok();\n});\n`;
const read = (source) => () => source;

test("reads the rows, and the tests each names", () => {
  const all = readDecisions(doc);
  assert.deepEqual(all.map((d) => d.id), ["P1", "P2"]);
  assert.deepEqual(all[1].tests, [{ file: "a.spec.ts", name: "no hour" }, { file: "a.spec.ts", name: "nor here" }]);
});

test("a guarding test changed or removed while its decision stands is caught", () => {
  const d = readDecisions(doc);
  assert.deepEqual(silentChanges(d, d, read(spec(0)), read(spec(3))).map((x) => [x.id, x.changed.length]), [["P2", 1]]);
  assert.deepEqual(silentChanges(d, d, read(spec(0)), read("")).map((x) => x.changed.length), [2]);
});

test("nothing is said when the decision's row changed with it, or when only a comment or another test did", () => {
  const d = readDecisions(doc);
  const rewritten = readDecisions(doc.replace("No hour", "Hours are back"));
  assert.deepEqual(silentChanges(d, rewritten, read(spec(0)), read(spec(3))), []);
  assert.deepEqual(silentChanges(d, d, read(spec(0)), read(spec(0).replace("a note", "another") + 'test("new", () => {\n});\n')), []);
});

test("finds a test written inside a loop", () => {
  assert.equal(testCode('for (const n of [1]) {\n  test(`ten fit on ${n}`, () => {\n    a();\n  });\n}', "ten fit on"), "test(`ten fit on ${n}`, () => {\na();\n});");
  assert.equal(testCode("", "ten"), null);
});
