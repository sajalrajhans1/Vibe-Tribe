// Cuts the painted world plate into LOD tiles (docs/world-v2-plan.md 6.4 and 7.3).
// L0: whole plate at 1376x768, one file. L1: whole plate at 2752x1536 as 4x2 tiles of 688x768.
// Every file is written as AVIF and WebP. Writes src/lib/world-plate.json (bundled with the app).
// Usage: node scripts/make-plate.mjs [design/raw3/plate.png] [--d2]
// v14: --d2 cuts the district-2 plate (scripts/d2-paste.mjs, 4128 x 2304) into public/world/d2/ instead: L0 as 2 x 1
// tiles at half size, L1 as 6 x 3 tiles; it writes src/lib/world-plate-d2.json.
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { GEN as GEN1, PLATE as PLATE1, toPx as toPx1, S as S1 } from "./world-geom.mjs";
import { D2, D2PX, d2Px } from "./d2-geom.mjs";
import { plateOf, toPxOf } from "./dn-geom.mjs";

// v15: --d <3|4|5> cuts a district 3-5 plate (scripts/dn-paste.mjs) into public/world/d<n>/: L0 always 2064 x 1152
// as 2 x 1 tiles (the whole city at a glance), a middle level at half size and L1 at full size, both in 688 px tiles
const DN = process.argv.includes("--d") ? Number(process.argv[process.argv.indexOf("--d") + 1]) : 0;
if (DN) {
  const P = plateOf(DN), SRC = `design/raw3/plate-d${DN}.png`, OUT = `public/world/d${DN}`;
  const meta = await sharp(SRC).metadata();
  if (meta.width !== P.px.w || meta.height !== P.px.h) throw new Error(`plate must be ${P.px.w}x${P.px.h}, got ${meta.width}x${meta.height}`);
  const hash = createHash("sha1");
  let total = 0;
  const CAP = 100 * 1024;
  const put = async (img, base, aq, wq) => {
    for (const [ext, fmt] of [["avif", (s, k) => s.avif({ quality: aq - k, effort: 6 })], ["webp", (s, k) => s.webp({ quality: wq - k, effort: 6 })]]) {
      let buf, k = 0;
      do buf = await fmt(img.clone(), k).toBuffer(), (k += 4);
      while (buf.length > CAP && k < 40);
      writeFileSync(`${base}.${ext}`, buf);
      hash.update(buf);
      total += buf.length;
    }
  };
  const levels = [];
  const cut = async (id, scale, cols, rows, aq, wq, sharpen) => {
    const w = Math.round(P.px.w * scale), h = Math.round(P.px.h * scale), tw = w / cols, th = h / rows;
    if (tw % 1 || th % 1) throw new Error(`${id}: ${w}x${h} does not split into ${cols}x${rows}`);
    mkdirSync(`${OUT}/${id}`, { recursive: true });
    const img = await sharp(SRC).resize(w, h, { kernel: "lanczos3" }).png().toBuffer();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let t = sharp(img).extract({ left: c * tw, top: r * th, width: tw, height: th });
      if (sharpen) t = t.sharpen({ sigma: 0.6 });
      await put(t, `${OUT}/${id}/${c}-${r}`, aq, wq);
    }
    levels.push({ id: `d${DN}/${id}`, pxPerUnit: +((P.px.w * scale) / P.w).toFixed(5), cols, rows, tileW: tw, tileH: th });
    console.log(`${id}: ${cols}x${rows} tiles of ${tw}x${th}`);
  };
  await cut("l0", 2064 / P.px.w, 2, 1, 22, 42, false);
  const half = { 3: [4, 2], 4: [5, 2], 5: [6, 3] }[DN], full = { 3: [8, 4], 4: [10, 5], 5: [12, 6] }[DN];
  await cut("lm", 0.5, half[0], half[1], 26, 50, false);
  await cut("l1", 1, full[0], full[1], 26, 62, true);
  const json = { w: P.w, h: +P.h.toFixed(2), cx: P.cx, cy: P.cy, v: hash.digest("hex").slice(0, 8), levels };
  writeFileSync(`src/lib/world-plate-d${DN}.json`, JSON.stringify(json, null, 2) + String.fromCharCode(10));
  console.log(`total ${(total / 1024).toFixed(0)} KB (both formats); wrote src/lib/world-plate-d${DN}.json v=${json.v}`);
  process.exit(0);
}

const D2MODE = process.argv.includes("--d2");
const SRC = process.argv.slice(2).find((a) => !a.startsWith("--")) || "design/raw3/plate.png";
const OUT = D2MODE ? "public/world/d2" : "public/world";
const GEN = D2MODE ? D2PX : GEN1, PLATE = D2MODE ? D2 : PLATE1, toPx = D2MODE ? d2Px : toPx1;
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

// v14: district 2 has 2.25x the area, so its tiles trade a little detail to keep the first view inside the budget
const AVIF = { quality: D2MODE ? 24 : 38, effort: 6 };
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

// v16.2: every tile carries a few pixels of its neighbours (a bleed) so neighbouring tiles overlap; the app fades
// each tile's edge over that overlap (PlateLayer), so no hairline or step shows where tiles meet or where a sharp
// tile meets the softer level under it. The plate is sharpened whole first, so tile edges get no sharpening halo.
const B0 = 6, B1 = 12;
/** Tile (c, r) of an image split into cols x rows, grown by `b` px on every side that has a neighbour. */
function bled(buf, W, H, cols, rows, c, r, b) {
  const tw = W / cols, th = H / rows;
  const l = Math.max(0, c * tw - b), t = Math.max(0, r * th - b);
  const rr = Math.min(W, (c + 1) * tw + b), bb = Math.min(H, (r + 1) * th + b);
  return sharp(buf).extract({ left: l, top: t, width: rr - l, height: bb - t });
}
mkdirSync(`${OUT}/l1`, { recursive: true });
// L0 is the placeholder under everything (L1 replaces it at almost every zoom), so it trades detail for weight
const L0C = D2MODE ? 2 : 1;
if (L0C === 1) await write(sharp(SRC).resize(GEN.w / 2, GEN.h / 2, { kernel: "lanczos3" }), `${OUT}/l0`, { avif: { quality: 22 }, webp: { quality: 42 } });
else {
  mkdirSync(`${OUT}/l0`, { recursive: true });
  const half = await sharp(SRC).resize(GEN.w / 2, GEN.h / 2, { kernel: "lanczos3" }).png().toBuffer();
  for (let c = 0; c < L0C; c++)
    await write(bled(half, GEN.w / 2, GEN.h / 2, L0C, 1, c, 0, B0), `${OUT}/l0/${c}-0`, { avif: { quality: 22 }, webp: { quality: 42 } });
}
const COLS = D2MODE ? 6 : 4, ROWS = D2MODE ? 3 : 2, TW = GEN.w / COLS, TH = GEN.h / ROWS;
const sharp1 = await sharp(SRC).sharpen({ sigma: 0.6 }).png().toBuffer();
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++)
    await write(bled(sharp1, GEN.w, GEN.h, COLS, ROWS, c, r, B1), `${OUT}/l1/${c}-${r}`);

const s = S1;
const json = {
  w: PLATE.w,
  h: +PLATE.h.toFixed(2),
  cx: PLATE.cx,
  cy: PLATE.cy,
  v: hash.digest("hex").slice(0, 8),
  levels: [
    { id: D2MODE ? "d2/l0" : "l0", pxPerUnit: +(s / 2).toFixed(5), cols: L0C, rows: 1, tileW: GEN.w / 2 / L0C, tileH: GEN.h / 2, ...(L0C > 1 && { bleed: B0 }) },
    { id: D2MODE ? "d2/l1" : "l1", pxPerUnit: +s.toFixed(5), cols: COLS, rows: ROWS, tileW: TW, tileH: TH, bleed: B1 },
  ],
};
const JSON_OUT = D2MODE ? "src/lib/world-plate-d2.json" : "src/lib/world-plate.json";
writeFileSync(JSON_OUT, JSON.stringify(json, null, 2) + String.fromCharCode(10));
console.log(`total ${(total / 1024).toFixed(0)} KB (both formats); wrote ${JSON_OUT} v=${json.v}`);
statSync(JSON_OUT);
