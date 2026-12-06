// Weight budget v2: the site must stay light. Runs before every build and fails it when art grows.
// Fix by resizing/compressing (scripts/optimize-sprites.mjs), never by raising the limits casually.
//
// Every sprite ships in a few widths, each as AVIF and WebP, and a browser loads one of each at most,
// so the folder total says little. Instead this bounds what a first view can load (images and the font):
//   desktop: the world base and every detail tile, every sprite at its largest width, outer city, logos, font
//   phone:   the world base (at a phone's home zoom the L0 plate is sharp enough, so no detail tiles), every
//            sprite at its middle width, outer city, logos, font
// v5 (5 Dec 2026): the plate is cut to the camera bounds at 0.57 px per world unit, so its tiles weigh more.
import fs from "fs";
import path from "path";

const KB = 1024;
const FILE_MAX = 120 * KB; // any single public file
const DESKTOP_MAX = 1100 * KB;
const PHONE_MAX = 750 * KB;
const FONT = 30 * KB; // v15: Fredoka, latin subset, one variable file (was Inter, 48KB)
const BANNED = /\.(png|jpe?g|gif|bmp|tiff?|mp4|mov|wav)$/i; // ship WebP/AVIF/SVG instead
const ALLOW = new Set(["favicon.ico"]);

const problems = [];
let total = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    const size = fs.statSync(p).size;
    total += size;
    if (ALLOW.has(e.name)) continue;
    if (size > FILE_MAX) problems.push(`${p} is ${Math.round(size / KB)}KB (max ${FILE_MAX / KB}KB)`);
    if (BANNED.test(e.name)) problems.push(`${p} uses a heavy format; convert it to .webp or .avif`);
  }
})("public");

const size = (f) => (fs.existsSync(f) ? fs.statSync(f).size : 0);
const manifest = JSON.parse(fs.readFileSync("src/lib/art-manifest.json", "utf8"));
const avifs = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith(".avif")).reduce((a, f) => a + size(`${d}/${f}`), 0) : 0);
// v14: once district 2 opens its wider plate replaces district 1's, so the heavier of the two counts
const l0 = Math.max(size("public/world/l0.avif"), avifs("public/world/d2/l0"));
const base = Math.max(size("public/world/l0.avif") + avifs("public/world/l1"), avifs("public/world/d2/l0") + avifs("public/world/d2/l1"));
// v15: districts 3-5: their whole-city first view loads L0 and the middle level (src/components/world/World.tsx caps
// the plate's pixel ratio at 1.5 there), never every full-detail tile; the heaviest district counts
let dn = 0;
for (const n of [3, 4, 5]) {
  const f = `src/lib/world-plate-d${n}.json`;
  const p = JSON.parse(fs.readFileSync(f, "utf8"));
  if (p.levels.length < 3) continue; // not painted yet (a copy of district 2's plate stands in)
  dn = Math.max(dn, p.levels.slice(0, 2).reduce((a, l) => a + avifs(`public/world/${l.id}`), 0));
}
const marks = fs.existsSync("public/brands")
  ? fs.readdirSync("public/brands").reduce((a, d) => a + size(`public/brands/${d}/mark.webp`), 0)
  : 0;
let big = 0, mid = 0;
for (const [id, a] of Object.entries(manifest)) {
  if (!a.base || !a.widths?.length) continue;
  const file = (w) => `public${a.base}-${w}.avif`;
  // v14: starter buildings (s-*) only load for member rooms that use them, at the size the whole-city first view
  // draws a building (about 300 px across), so they count at their smallest width
  const starter = id.startsWith("s-");
  const largest = a.widths[starter ? 0 : a.widths.length - 1], middle = a.widths[starter ? 0 : Math.min(1, a.widths.length - 1)];
  if (!fs.existsSync(file(largest))) problems.push(`${id}: ${file(largest)} is missing (run node scripts/optimize-sprites.mjs)`);
  big += size(file(largest));
  mid += size(file(middle));
}
// v7: the outer city under the plate loads on every view (no cloud atlas or water glints any more)
const motion = size("public/world/outer-0.avif") + size("public/world/outer-1.avif");
// v15: the community HUD on every view: its three icons and the two button frames (Play free, Sign in)
const hud = ["i-chat", "i-clan", "i-friends", "btn-green", "btn-blue"].reduce((a, f) => a + size(`public/ui/${f}.webp`), 0);
const desktop = Math.max(base, dn) + big + marks + motion + FONT + hud;
const phone = Math.max(l0, dn) + mid + marks + motion + FONT + hud;
if (desktop > DESKTOP_MAX) problems.push(`desktop first view can reach ${Math.round(desktop / KB)}KB (max ${DESKTOP_MAX / KB}KB)`);
if (phone > PHONE_MAX) problems.push(`phone first view can reach ${Math.round(phone / KB)}KB (max ${PHONE_MAX / KB}KB)`);

if (problems.length) {
  console.error("Weight budget failed:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(
  `Weight budget ok: first view at most ${Math.round(desktop / KB)}KB desktop / ${Math.round(phone / KB)}KB phone ` +
    `(budgets ${DESKTOP_MAX / KB}/${PHONE_MAX / KB}KB); every file under ${FILE_MAX / KB}KB; public/ holds ${Math.round(total / KB)}KB in all sizes`,
);
