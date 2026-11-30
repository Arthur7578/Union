#!/usr/bin/env node
// Rebuilds the proposals of a QA run made in a Claude Code session from its
// PR comment, in the layout qa-keep.yml reads from an Actions artifact:
// <out-dir>/proposals/report.json and <out-dir>/proposals/<file>.
//   node .github/qa/from-comment.mjs <comment.md> <out-dir>
// The comment is written by comment.mjs with QA_SOURCE=session: an index
// `<!-- qa-files {"Q1": ["apps/web/e2e/…"]} -->` and, per file, its path in
// backticks followed by a ```` fence holding the file.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [commentPath, outDir] = process.argv.slice(2);
if (!commentPath || !outDir) {
  console.error("usage: from-comment.mjs <comment.md> <out-dir>");
  process.exit(2);
}
const comment = readFileSync(commentPath, "utf8").replace(/\r\n/g, "\n");
if (!comment.includes("<!-- qa-source: session -->")) {
  console.error("This QA comment was not written by a session run.");
  process.exit(1);
}
const match = comment.match(/<!-- qa-files (\{.*?\}) -->/s);
const index = match ? JSON.parse(match[1]) : {};

const proposals = path.join(outDir, "proposals");
const findings = [];
for (const [id, files] of Object.entries(index)) {
  const found = [];
  for (const file of files) {
    if (path.isAbsolute(file) || file.split("/").includes("..")) continue;
    const start = `\`${file}\`\n\n\`\`\`\``;
    const at = comment.indexOf(start);
    if (at < 0) continue;
    const open = comment.indexOf("\n", at + start.length); // end of the ````lang line
    const close = comment.indexOf("\n````\n", open);
    if (open < 0 || close < 0) continue;
    const target = path.join(proposals, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, comment.slice(open + 1, close) + "\n");
    found.push(file);
  }
  findings.push({ id, files: found });
}
mkdirSync(proposals, { recursive: true });
writeFileSync(path.join(proposals, "report.json"), JSON.stringify({ findings }, null, 2) + "\n");
console.log(`Rebuilt ${findings.reduce((n, f) => n + f.files.length, 0)} file(s) for ${findings.length} finding(s).`);
