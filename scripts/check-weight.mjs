// Weight budget: the site must stay light. Runs before every build and fails it if
// anything in public/ is too big. Fix by resizing/compressing (scripts/optimize-art.mjs),
// never by raising the limits casually.
import fs from "fs";
import path from "path";

const FILE_MAX = 120 * 1024; // any single public file
const TOTAL_MAX = 1.5 * 1024 * 1024; // everything in public/
const BANNED = /\.(png|jpe?g|gif|bmp|tiff?|mp4|mov|wav)$/i; // ship WebP/SVG/AVIF instead
const ALLOW = new Set(["favicon.ico"]);

let total = 0;
const problems = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    const size = fs.statSync(p).size;
    total += size;
    if (ALLOW.has(e.name)) continue;
    if (size > FILE_MAX) problems.push(`${p} is ${Math.round(size / 1024)}KB (max ${FILE_MAX / 1024}KB)`);
    if (BANNED.test(e.name)) problems.push(`${p} uses a heavy format; convert it to .webp`);
  }
})("public");
if (total > TOTAL_MAX) problems.push(`public/ totals ${Math.round(total / 1024)}KB (max ${TOTAL_MAX / 1024}KB)`);

if (problems.length) {
  console.error("Weight budget failed:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`Weight budget ok: public/ is ${Math.round(total / 1024)}KB`);
