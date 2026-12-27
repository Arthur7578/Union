import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * No screen writes its words in the code: they come from the dictionaries, in
 * both languages. Whole screens were English only (forms, groups, duplicates)
 * because nothing said so.
 */

const ROOT = join(__dirname, "../..");
/** Read by nobody in particular: names, and what stays the same in French. */
const SAME = new Set(["Union", "RSVP"]);
const SPOKEN = new Set(["aria-label", "title", "placeholder", "alt", "label", "subtitle"]);

const screens = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return screens(path);
    return path.endsWith(".tsx") && !path.endsWith(".test.tsx") ? [path] : [];
  });

/** The words a file writes itself, as "line: words". */
function wordsInCode(name: string, source: string): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const say = (node: ts.Node, text: string) => {
    const words = text.replace(/&\w+;/g, " ").trim().replace(/\s+/g, " ");
    if (!/\p{L}{3}/u.test(words) || SAME.has(words)) return;
    found.push(`${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${words}`);
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) say(node, node.text);
    if (ts.isJsxAttribute(node) && SPOKEN.has(node.name.getText()) && node.initializer && ts.isStringLiteral(node.initializer))
      say(node, node.initializer.text);
    // What an error falls back to: `e instanceof Error ? e.message : "…"`.
    if (ts.isConditionalExpression(node) && node.condition.getText().includes("instanceof Error") && ts.isStringLiteral(node.whenFalse))
      say(node.whenFalse, node.whenFalse.text);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe("words written in the code", () => {
  it("are found in text, labels and error messages", () => {
    const source = `<p title="Move up">Hello there {t.name} &amp; {e instanceof Error ? e.message : "Couldn't save."}</p>`;
    expect(wordsInCode("a.tsx", source)).toEqual(["1: Move up", "1: Hello there", "1: Couldn't save."]);
    expect(wordsInCode("a.tsx", `<p title={t.up}>Union · {t.name}</p>`)).toEqual(["1: Union ·"]);
    expect(wordsInCode("a.tsx", `<p title={t.up}>RSVP</p>`)).toEqual([]);
  });

  it("are on no screen", () => {
    const files = [...screens("app"), ...screens("components")];
    expect(files.length).toBeGreaterThan(100);
    expect(files.flatMap((f) => wordsInCode(f, readFileSync(join(ROOT, f), "utf8")).map((w) => `${f}:${w}`))).toEqual([]);
  });
});
