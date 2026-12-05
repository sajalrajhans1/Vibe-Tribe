// Encodes the cut-out world sprites at several widths, as AVIF and WebP, and writes src/lib/art-manifest.json
// (docs/world-v2-plan.md 6.4). Run after scripts/cutout.mjs.
// Usage: node scripts/optimize-sprites.mjs
import sharp from "sharp";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { measure } from "./sprite-geom.mjs";

// Everything built on the A01 plot master shares its camera. Its footprint measures 1.834:1 instead of 2:1,
// so sprites are drawn 0.917x as tall to sit on the plate's 2:1 grid.
const SY = 0.917;
// The plot master's plinth face is 4.8% of the footprint width; anchor on the middle of it.
const PLINTH_HALF = 0.024;

const SPRITES = [
  // the plaza's largest width trades quality for staying under the 120 KB file limit
  // Tribe Center: the plaza with the glass rotunda (B01)
  { id: "plaza", src: "design/cut3/tribe-2.png", widths: [640, 960, 1280], fill: 0.98, q: { 960: { avif: 44, webp: 70 }, 1280: { avif: 36, webp: 56 } } },
  // the starter room for a member draft before they upload their own art (src/lib/drafts.ts)
  { id: "plot-c", src: "design/cut3/plot-c.png", widths: [320, 480], fill: 0.96 },
  // open plots (v5): two different building sites on the same plinth as the buildings, alternated over the free lots
  { id: "site-a", src: "design/cut3/site-crane-a.png", widths: [320, 480, 720], fill: 0.96, q: { 720: { avif: 46, webp: 72 } } },
  { id: "site-b", src: "design/cut3/site-early-a.png", widths: [320, 480, 720], fill: 0.96, q: { 720: { avif: 46, webp: 72 } } },
  // brand buildings (B02-B12): the logo as a rooftop sculpture, the building says what the product does
  ...["breezedeploy", "colateral", "vital", "novafront", "dollarvibeclub", "b2g-pomodoro", "tommyyipxyz", "hey-quad", "yiplabs", "vestige", "srmedia", "virivox"].map(
    (slug) => ({ id: `b-${slug}`, src: `design/cut3/b-${slug}-${slug === "tommyyipxyz" ? 2 : 1}.png`, widths: [320, 480, 720], fill: 0.96, q: { 720: { avif: 46, webp: 72 } } }),
  ),
];

// keep memory low: this runs next to a dev server and a browser
sharp.cache(false);
sharp.concurrency(1);

mkdirSync("public/sprites", { recursive: true });
const FORCE = process.argv.includes("--force");
const old = existsSync("src/lib/art-manifest.json") ? JSON.parse(readFileSync("src/lib/art-manifest.json", "utf8")) : {};
const manifest = {};
for (const s of SPRITES) {
  if (!existsSync(s.src)) {
    console.log(`skip ${s.id}: ${s.src} missing`);
    continue;
  }
  // unchanged source and settings: keep the files already encoded (pass --force to redo everything)
  const src = createHash("sha1").update(readFileSync(s.src)).update(JSON.stringify(s)).digest("hex").slice(0, 12);
  if (!FORCE && old[s.id]?.src === src && s.widths.every((w) => existsSync(`public/sprites/${s.id}-${w}.webp`))) {
    manifest[s.id] = old[s.id];
    continue;
  }
  const { data, info } = await sharp(s.src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const m = measure(data, info.width, info.height);
  const cornerY = Math.round(m.cornerBottom - PLINTH_HALF * (m.right - m.left));
  const hash = createHash("sha1");
  const sizes = [];
  for (const w of s.widths) {
    const img = sharp(s.src).resize(w, null, { kernel: "lanczos3" });
    const q = s.q?.[w] ?? { avif: 50, webp: 78 };
    const avif = await img.clone().avif({ quality: q.avif, effort: 6 }).toBuffer();
    const webp = await img.clone().webp({ quality: q.webp, alphaQuality: 80, effort: 6, smartSubsample: true }).toBuffer();
    writeFileSync(`public/sprites/${s.id}-${w}.avif`, avif);
    writeFileSync(`public/sprites/${s.id}-${w}.webp`, webp);
    hash.update(avif).update(webp);
    sizes.push(`${w}: ${(avif.length / 1024).toFixed(1)}/${(webp.length / 1024).toFixed(1)} KB`);
  }
  const v = hash.digest("hex").slice(0, 8);
  const top = s.widths[s.widths.length - 1];
  manifest[s.id] = {
    url: `/sprites/${s.id}-${top}.webp?v=${v}`,
    base: `/sprites/${s.id}`,
    widths: s.widths,
    v,
    w: m.w, h: m.h, left: m.left, right: m.right, cornerY, topY: m.cornerTop, sy: SY, fill: s.fill, src, plinth: m.plinth,
  };
  console.log(`${s.id} ${m.w}x${m.h} cornerY ${cornerY} (avif/webp ${sizes.join(", ")})`);
}

writeFileSync("src/lib/art-manifest.json", JSON.stringify(manifest, null, 2) + "\n");
console.log(`wrote src/lib/art-manifest.json (${Object.keys(manifest).length} sprites)`);
