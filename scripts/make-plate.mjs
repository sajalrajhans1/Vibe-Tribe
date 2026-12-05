// Cuts the painted world plate into LOD tiles (docs/world-v2-plan.md 6.4 and 7.3).
// L0: whole plate at 1376x768, one file. L1: whole plate at 2752x1536 as 4x2 tiles of 688x768.
// Every file is written as AVIF and WebP. Writes src/lib/world-plate.json (bundled with the app).
// Usage: node scripts/make-plate.mjs [design/raw3/plate.png]
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { GEN, PLATE, toPx } from "./world-geom.mjs";

const SRC = process.argv[2] || "design/raw3/plate.png";
const OUT = "public/world";
const meta = await sharp(SRC).metadata();
if (meta.width !== GEN.w || meta.height !== GEN.h) throw new Error(`plate must be ${GEN.w}x${GEN.h}, got ${meta.width}x${meta.height}`);

// QA: the painted white foundation should sit on the plaza diamond of the guide (v5: 1280 x 640 units at 0,180)
{
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const [cx, cy] = toPx([0, 180]);
  const ext = { l: [1e9, 0], r: [-1, 0], t: [0, 1e9], b: [0, -1] };
  for (let y = Math.round(cy - 240); y < cy + 240; y++)
    for (let x = Math.round(cx - 420); x < cx + 420; x++) {
      const i = (y * info.width + x) * 3, r = data[i], g = data[i + 1], b = data[i + 2];
      if (Math.min(r, g, b) < 228 || Math.max(r, g, b) - Math.min(r, g, b) > 14) continue;
      if (x < ext.l[0]) ext.l = [x, y];
      if (x > ext.r[0]) ext.r = [x, y];
      if (y < ext.t[1]) ext.t = [x, y];
      if (y > ext.b[1]) ext.b = [x, y];
    }
  const want = { l: toPx([-640, 180]), r: toPx([640, 180]), t: toPx([0, -140]), b: toPx([0, 500]) };
  const off = Object.fromEntries(Object.keys(want).map((k) => [k, [Math.round(ext[k][0] - want[k][0]), Math.round(ext[k][1] - want[k][1])]]));
  console.log("plaza foundation offset from the guide (px, x/y):", JSON.stringify(off));
}

const AVIF = { quality: 38, effort: 6 };
const WEBP = { quality: 62, effort: 6 };
const CAP = 100 * 1024;
const hash = createHash("sha1");
let total = 0;
async function write(img, base, q = {}) {
  const avif = { ...AVIF, ...q.avif }, webp = { ...WEBP, ...q.webp };
  for (const [ext, fmt] of [["avif", (s, k) => s.avif({ ...avif, quality: avif.quality - k })], ["webp", (s, k) => s.webp({ ...webp, quality: webp.quality - k })]]) {
    // busy tiles (dense forest) step quality down until they fit the per-file limit
    let buf, k = 0;
    do buf = await fmt(img.clone(), k).toBuffer(), (k += 4);
    while (buf.length > CAP && k < 40);
    writeFileSync(`${base}.${ext}`, buf);
    hash.update(buf);
    total += buf.length;
    const kb = (buf.length / 1024).toFixed(1);
    console.log(`${base}.${ext}  ${kb} KB`);
  }
}

mkdirSync(`${OUT}/l1`, { recursive: true });
// L0 is the placeholder under everything (L1 replaces it at almost every zoom), so it trades detail for weight
await write(sharp(SRC).resize(GEN.w / 2, GEN.h / 2, { kernel: "lanczos3" }), `${OUT}/l0`, { avif: { quality: 22 }, webp: { quality: 42 } });
const COLS = 4, ROWS = 2, TW = GEN.w / COLS, TH = GEN.h / ROWS;
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++)
    await write(sharp(SRC).extract({ left: c * TW, top: r * TH, width: TW, height: TH }).sharpen({ sigma: 0.6 }), `${OUT}/l1/${c}-${r}`);

const s = GEN.w / PLATE.w;
const json = {
  w: PLATE.w,
  h: +PLATE.h.toFixed(2),
  cx: PLATE.cx,
  cy: PLATE.cy,
  v: hash.digest("hex").slice(0, 8),
  levels: [
    { id: "l0", pxPerUnit: +(s / 2).toFixed(5), cols: 1, rows: 1, tileW: GEN.w / 2, tileH: GEN.h / 2 },
    { id: "l1", pxPerUnit: +s.toFixed(5), cols: COLS, rows: ROWS, tileW: TW, tileH: TH },
  ],
};
writeFileSync("src/lib/world-plate.json", JSON.stringify(json, null, 2) + "\n");
console.log(`total ${(total / 1024).toFixed(0)} KB (both formats); wrote src/lib/world-plate.json v=${json.v}`);
statSync("src/lib/world-plate.json");
