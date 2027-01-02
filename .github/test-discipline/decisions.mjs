// Decisions written in docs/decisions/*.md, each guarded by tests. Changing
// one of those tests without touching the decision's row would undo, in
// silence, what someone else chose: check.mjs stops the PR there.

/** The rows of a decisions table: { id, text, row, tests: [{ file, name }] }. */
export function readDecisions(markdown) {
  return markdown
    .split("\n")
    .map((row) => ({ row: row.trim(), cells: row.split("|").map((c) => c.trim()) }))
    .filter(({ cells }) => /^[A-Z]+\d+$/.test(cells[1] ?? ""))
    .map(({ row, cells }) => {
      const tests = [];
      let file = null;
      // A file in backticks, then the names of its tests in quotes.
      for (const [, path, name] of cells.at(-2).matchAll(/`([^`]+)`|"([^"]+)"/g)) {
        if (path) file = path;
        else if (file) tests.push({ file, name });
      }
      return { id: cells[1], text: cells[2], by: cells[3], row, tests };
    });
}

/** The code of the test whose name holds `name`, without its comments; null if there is none. */
export function testCode(source, name) {
  const lines = source.split("\n");
  const start = lines.findIndex((l) => /^\s*(test|it)\b/.test(l) && l.includes(name));
  if (start < 0) return null;
  const indent = lines[start].match(/^\s*/)[0];
  const end = lines.findIndex((l, i) => i > start && l.startsWith(`${indent}});`));
  return lines
    .slice(start, end < 0 ? undefined : end + 1)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("//"))
    .join("\n");
}

/**
 * The decisions whose tests changed while their row did not.
 * `before` and `after` read a file on main and on the branch ("" when absent).
 */
export function silentChanges(decisionsBefore, decisionsAfter, before, after) {
  const rows = new Set(decisionsAfter.map((d) => d.row));
  return decisionsBefore
    .filter((d) => rows.has(d.row))
    .map((d) => ({ ...d, changed: d.tests.filter((t) => testCode(before(t.file), t.name) !== testCode(after(t.file), t.name)) }))
    .filter((d) => d.changed.length);
}
