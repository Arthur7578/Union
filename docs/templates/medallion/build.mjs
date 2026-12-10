// Builds the medallion template's CSS, SVG defs and image assets from
// Margot's single-file prototype. Usage:
//   node build.mjs <prototype.html> <repoRoot>
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const [, , SRC, ROOT] = process.argv;
const require = createRequire(path.join(ROOT, "package.json"));
const postcss = require("postcss");

const html = fs.readFileSync(SRC, "utf8");
const lines = html.split("\n");
const OUT_CSS = path.join(ROOT, "apps/web/app/guest/[token]/medallion/medallion.css");
const OUT_DEFS = path.join(ROOT, "apps/web/app/guest/[token]/medallion/defs.generated.ts");
const ASSETS = path.join(ROOT, "apps/web/public/templates/medallion");
fs.mkdirSync(ASSETS, { recursive: true });
// Hashed files are regenerated; named ones (car, paintings, stamp) are kept.
for (const f of fs.readdirSync(ASSETS)) if (/^[0-9a-f]{10}\./.test(f)) fs.rmSync(path.join(ASSETS, f));

// ---------- images: data URIs become files ----------
const written = new Map();
function assetFor(ext, b64) {
  b64 = decodeURIComponent(b64);
  b64 = b64.slice(0, b64.length - (b64.length % 4));
  const buf = Buffer.from(b64, "base64");
  const h = crypto.createHash("sha1").update(buf).digest("hex").slice(0, 10);
  const name = `${h}.${ext === "jpeg" ? "jpg" : ext}`;
  if (!written.has(name)) {
    fs.writeFileSync(path.join(ASSETS, name), buf);
    written.set(name, buf.length);
  }
  return `/templates/medallion/${name}`;
}
const RASTER = /data:image\/(png|jpeg|webp)(?:;|%3B)base64(?:,|%2C)([A-Za-z0-9+/=%]+)/g;
const externalise = (s) => s.replace(RASTER, (_, ext, b64) => assetFor(ext, b64));

// ---------- the classes the guest page uses ----------
const guestStart = lines.findIndex((l) => l.includes('<div class="bar" id="bar">'));
const guestEnd = lines.findIndex((l) => l.includes('<aside class="panel"'));
const guestMarkup = lines.slice(guestStart, guestEnd).join("\n");
const defsStart = lines.findIndex((l) => l.startsWith('<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="inkNoise"'));
const defsMarkup = lines.slice(defsStart, defsStart + 3).join("\n");
const used = new Set();
for (const m of (guestMarkup + defsMarkup).matchAll(/class="([^"]+)"/g)) m[1].split(/\s+/).forEach((c) => c && used.add(c));
// Classes the scripts add, and the shell's.
for (const c of `phone screen cv-paper cv-ring cv-jour std-ring hw-line hw-st hw-ic hw-pill hw-lb uw-dh hw-cta hw-anchor hw-on
  play moved settled past flipped pastB rt-car-on on pass vis in oncover away active scrim sheet toast grab x sub cal-list
  tf open got no merci closed`.split(/\s+/)) used.add(c);
// The envelope opening and the prototype's own chrome are not part of the template.
for (const c of `fp op top tabs panel stage view states-btn mobile-switch org plan toc doc box`.split(/\s+/)) used.delete(c);

const classesOf = (sel) => [...sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]);
const idsOf = (sel) => [...sel.matchAll(/#([\w-]+)/g)].map((m) => m[1]);
const usedIds = new Set([...(guestMarkup + defsMarkup).matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
["screen", "dock", "s-std", "s-cadre"].forEach((i) => usedIds.add(i));
["v-organisateur", "v-plan", "top", "openPhoto", "phone"].forEach((i) => usedIds.delete(i));

function keepSelector(sel) {
  const s = sel.trim();
  if (/^(html|body|:root|\*|\*::before|\*::after|button|input|textarea|select|a|\[hidden\]|:focus-visible)\b/.test(s)) return "base";
  if (/\bbody\.|body:not|\bhtml\./.test(s)) return null;
  const cls = classesOf(s), ids = idsOf(s);
  if (cls.some((c) => !used.has(c))) return null;
  if (ids.some((i) => !usedIds.has(i))) return null;
  return "ok";
}
function scope(sel) {
  const s = sel.trim();
  if (/^(html|body|:root)$/.test(s)) return ".mdl";
  if (/^(html|body),?/.test(s)) return s.replace(/^(html|body)/, ".mdl");
  if (s.startsWith(":root")) return s.replace(":root", ".mdl");
  return `.mdl ${s}`;
}

// ---------- CSS ----------
const styleStart = lines.findIndex((l, i) => i > 15 && l.trim() === "<style>");
const styleEnd = lines.findIndex((l, i) => i > styleStart && l.trim() === "</style>");
const css = lines.slice(styleStart + 1, styleEnd).join("\n");
const root = postcss.parse(css);
const keyframes = new Set();
root.walkAtRules("keyframes", (at) => keyframes.add(at.params));
let dropped = 0, kept = 0;
root.walkRules((rule) => {
  if (rule.parent?.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
  const sels = rule.selectors.filter((s) => keepSelector(s));
  if (!sels.length) { rule.remove(); dropped++; return; }
  kept++;
  rule.selectors = sels.map(scope);
});
root.walkAtRules((at) => { if (at.name === "media" && !at.nodes?.length) at.remove(); });
// Keyframes get a prefix so they can't collide with the app's.
root.walkAtRules("keyframes", (at) => { at.params = `mdl-${at.params}`; });
root.walkDecls(/^(animation|animation-name)$/, (d) => {
  d.value = d.value.split(",").map((part) => part.replace(/[\w-]+/g, (w) => (keyframes.has(w) ? `mdl-${w}` : w))).join(",");
});
// Fonts come from next/font variables.
root.walkDecls(/^--(display|serif|script|sans)$/, (d) => {
  d.value = {
    "--display": 'var(--font-mdl-display),"EB Garamond",Georgia,serif',
    "--serif": 'var(--font-guest-serif),Garamond,Georgia,serif',
    "--script": 'var(--font-mdl-script),"Snell Roundhand","Apple Chancery",cursive',
    "--sans": 'var(--font-mdl-sans),-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif',
  }[d.prop];
});
// The prototype names its faces with either quote; both point at our self-hosted copies.
const FAMILY = {
  "Monsieur La Doulaise": "var(--font-mdl-monogram)",
  "Pinyon Script": "var(--font-mdl-script)",
  "Cormorant Garamond": "var(--font-mdl-display)",
  "EB Garamond": "var(--font-guest-serif)",
  "Instrument Sans": "var(--font-mdl-sans)",
};
root.walkDecls((d) => {
  if (!/^(font|font-family|--)/.test(d.prop)) return;
  for (const [name, v] of Object.entries(FAMILY)) d.value = d.value.split(`"${name}"`).join(v).split(`'${name}'`).join(v);
});
const header = `/* The medallion template (Margot's iteration of the wedding page), built
   from her prototype by docs/templates/medallion/build.mjs: only the rules the
   guest page uses, scoped under .mdl, images moved to /templates/medallion.
   Regenerate rather than edit by hand; adjustments go in medallion-app.css. */\n`;
fs.writeFileSync(OUT_CSS, header + externalise(root.toString()).replace(/\n{3,}/g, "\n\n") + "\n");

// ---------- SVG defs (filters, symbols, paper pattern) ----------
const defs = externalise(defsMarkup);
fs.writeFileSync(
  OUT_DEFS,
  `// Generated by docs/templates/medallion/build.mjs from Margot's prototype:\n// the SVG filters, symbols and paper pattern the medallion page refers to.\nexport const MEDALLION_DEFS = ${JSON.stringify(defs)};\n`,
);

console.log({ kept, dropped, assets: [...written.entries()], cssBytes: fs.statSync(OUT_CSS).size, defsBytes: defs.length });
const leftover = (root.toString().match(/data:image\/svg[^)]{0,80}/g) || []).length;
console.log("svg data uris left:", leftover);

// ---------- the moments' line drawings ----------
// In the prototype's order: pétanque, grasse matinée, cérémonie, cocktail,
// dîner, surprise, la fête, brunch.
const ICON_KEYS = ["petanque", "sunrise", "rings", "cocktail", "dinner", "gift", "party", "brunch"];
const icons = [...guestMarkup.matchAll(/<svg class="tl-ic scene-line" viewBox="0 0 160 130"[^>]*>([\s\S]*?)<\/svg>/g)].map((m) => m[1].trim());
if (icons.length !== ICON_KEYS.length) throw new Error(`expected ${ICON_KEYS.length} moment drawings, found ${icons.length}`);
fs.writeFileSync(
  path.join(ROOT, "apps/web/app/guest/[token]/medallion/icons.generated.ts"),
  `// Generated by docs/templates/medallion/build.mjs from Margot's prototype:\n// the line drawing beside each moment (viewBox 0 0 160 130), drawn stroke by stroke.\nimport type { MomentIcon } from "@union/shared";\n\nexport const MOMENT_DRAWINGS: Record<MomentIcon, string> = ${JSON.stringify(Object.fromEntries(ICON_KEYS.map((k, i) => [k, icons[i]])), null, 2)};\n`,
);
