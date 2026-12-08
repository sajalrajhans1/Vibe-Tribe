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
  // v14 starter buildings (S01-S10): a member without their own art gets one by category, their logo on its sign
  ...["tech", "studio", "shop", "cafe", "gym", "agency", "academy", "finance", "arcade", "workshop", "travel", "lab", "eco", "music", "home", "cowork", "logistics", "clinic"].map(
    (t) => ({ id: `s-${t}`, src: `design/cut3/s-${t}.png`, widths: [320, 480], fill: 0.96, sign: true, q: { 320: { avif: 22, webp: 70 }, 480: { avif: 46, webp: 72 } } }),
  ),
];

/**
 * v14: finds a starter building's flat cyan sign panel, repaints it a neutral light grey (the page draws the
 * member's logo over it) and returns its corners: top-left, top-right and bottom-left, in source pixels.
 */
function takeSign(data, w, h) {
  const cy = (i) => { const r = data[i], g = data[i + 1], b = data[i + 2]; return data[i + 3] > 128 && g > 170 && b > 170 && g - r > 90 && b - r > 90; };
  // the largest connected cyan region is the sign (screens and glass can glint cyan too)
  const lab = new Int32Array(w * h).fill(-1);
  let best = [], id = 0;
  for (let p = 0; p < w * h; p++) {
    if (lab[p] >= 0 || !cy(p * 4)) continue;
    const comp = [], stack = [p];
    lab[p] = id;
    while (stack.length) {
      const q = stack.pop(), x = q % w, y = (q - x) / w;
      comp.push(q);
      for (const n of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1])
        if (n >= 0 && lab[n] < 0 && cy(n * 4)) { lab[n] = id; stack.push(n); }
    }
    if (comp.length > best.length) best = comp;
    id++;
  }
  if (!best.length) throw new Error("no cyan sign found");
  const xs = best.map((q) => q % w), ys = best.map((q) => Math.floor(q / w));
  const lo = (a) => a.reduce((m, v) => Math.min(m, v), Infinity), hi = (a) => a.reduce((m, v) => Math.max(m, v), -Infinity);
  const X0 = lo(xs), X1 = hi(xs), Y0 = lo(ys), Y1 = hi(ys);
  // per column: top and bottom; per row: left and right (rounded corners are skipped by using the middle 60%)
  const top = new Map(), bot = new Map(), lft = new Map(), rgt = new Map();
  best.forEach((q, k) => {
    const x = xs[k], y = ys[k];
    top.set(x, Math.min(top.get(x) ?? 1e9, y)); bot.set(x, Math.max(bot.get(x) ?? -1, y));
    lft.set(y, Math.min(lft.get(y) ?? 1e9, x)); rgt.set(y, Math.max(rgt.get(y) ?? -1, x));
  });
  const fit = (m, a, b) => { // least squares v = s * k + c over keys k in [a, b]
    const pts = [...m].filter(([k]) => k >= a && k <= b);
    const n = pts.length, sk = pts.reduce((t, [k]) => t + k, 0), sv = pts.reduce((t, [, v]) => t + v, 0);
    const skk = pts.reduce((t, [k]) => t + k * k, 0), skv = pts.reduce((t, [k, v]) => t + k * v, 0);
    const sl = (n * skv - sk * sv) / (n * skk - sk * sk || 1);
    return { s: sl, c: (sv - sl * sk) / n };
  };
  const mx = (X1 - X0) * 0.2, my = (Y1 - Y0) * 0.2;
  const T = fit(top, X0 + mx, X1 - mx), B = fit(bot, X0 + mx, X1 - mx); // y = s x + c
  const L = fit(lft, Y0 + my, Y1 - my), R = fit(rgt, Y0 + my, Y1 - my); // x = s y + c
  // corner where the line y = A.s x + A.c meets x = V.s y + V.c
  const meet = (A, V) => { const y = (A.s * V.c + A.c) / (1 - A.s * V.s); return [V.s * y + V.c, y]; };
  const [x0, y0] = meet(T, L), [x1, y1] = meet(T, R), [x2, y2] = meet(B, L);
  // repaint the sign (and its anti-aliased rim) the panel's light grey, keeping its shading
  const near = new Uint8Array(w * h);
  for (const q of best) near[q] = 1;
  for (let y = Y0 - 3; y <= Y1 + 3; y++) for (let x = X0 - 3; x <= X1 + 3; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const i = (y * w + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
    const k = Math.min(1, Math.max(0, (Math.min(g, b) - r - 30) / 90));
    if (k <= 0 || data[i + 3] < 8) continue;
    const l = (r + g + b) / 3;
    for (const [c, v] of [[0, 236], [1, 240], [2, 242]]) data[i + c] = Math.round(data[i + c] * (1 - k) + Math.min(255, v * (0.6 + l / 640)) * k);
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  return { x0: r1(x0), y0: r1(y0), x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2) };
}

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
  const sign = s.sign ? takeSign(data, info.width, info.height) : undefined;
  const srcImg = s.sign ? await sharp(data, { raw: info }).png().toBuffer() : s.src;
  const cornerY = Math.round(m.cornerBottom - PLINTH_HALF * (m.right - m.left));
  const hash = createHash("sha1");
  const sizes = [];
  for (const w of s.widths) {
    const img = sharp(srcImg).resize(w, null, { kernel: "lanczos3" });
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
    ...(sign && { sign }),
  };
  console.log(`${s.id} ${m.w}x${m.h} cornerY ${cornerY} (avif/webp ${sizes.join(", ")})`);
}

writeFileSync("src/lib/art-manifest.json", JSON.stringify(manifest, null, 2) + "\n");
console.log(`wrote src/lib/art-manifest.json (${Object.keys(manifest).length} sprites)`);
