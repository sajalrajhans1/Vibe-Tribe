// A22 (v7): encodes the outpainted outer city (design/raw3/outer-out-2.png, made from scripts/outer-crop.mjs) as one
// low-detail layer under the plate, and writes src/lib/world-outer.json with its place in world units.
// Usage: node scripts/make-outer.mjs [design/raw3/outer-out-3.png] [design/raw3/plate-v8.png]
import sharp from "sharp";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { PLATE } from "./world-geom.mjs";

const SRC = process.argv[2] ?? "design/raw3/outer-out-3.png";
const K = 1706 / 2752; // the plate's share of the outer canvas width (outer-crop.mjs)
const meta = await sharp(SRC).metadata();
const w = PLATE.w / K, h = (w * meta.height) / meta.width;
const W = 1920, H = Math.round((W * meta.height) / meta.width);
// v9: the plate itself (scripts/make-plate.mjs source) is painted into the outer image where it lies, fading out over
// its outermost band, so where the detailed plate's own rim fades (world.module.css .plateRim) both layers show the
// same city and nothing ghosts. Well inside, under the opaque plate, it is blurred so it costs almost nothing.
const PLATE_SRC = process.argv[3] ?? "design/raw3/plate-v8.png";
const full = await sharp(SRC).resize(W, H, { kernel: "lanczos3" }).removeAlpha().toBuffer();
const pw0 = Math.round(W * K), ph0 = Math.round(H * K), pl = Math.round((W - pw0) / 2), pt = Math.round((H - ph0) / 2);
const RX = 0.045, RY = 0.07; // the plate's fade band in the outer image (a little wider than .plateRim's 3% / 5%)
const { data: pd } = await sharp(PLATE_SRC).resize(pw0, ph0, { fit: "fill", kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const rgba = Buffer.alloc(pw0 * ph0 * 4);
const ramp = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
for (let y = 0; y < ph0; y++) for (let x = 0; x < pw0; x++) {
  const ax = ramp(Math.min(x, pw0 - 1 - x) / (pw0 * RX)), ay = ramp(Math.min(y, ph0 - 1 - y) / (ph0 * RY));
  const i = y * pw0 + x;
  rgba[i * 4] = pd[i * 3]; rgba[i * 4 + 1] = pd[i * 3 + 1]; rgba[i * 4 + 2] = pd[i * 3 + 2];
  rgba[i * 4 + 3] = Math.round(ax * ay * 255);
}
const withPlate = await sharp(full).composite([{ input: await sharp(rgba, { raw: { width: pw0, height: ph0, channels: 4 } }).png().toBuffer(), left: pl, top: pt }]).toBuffer();
const pw = Math.round(pw0 * 0.84), ph = Math.round(ph0 * 0.76);
const mid = await sharp(withPlate).extract({ left: Math.round((W - pw) / 2), top: Math.round((H - ph) / 2), width: pw, height: ph }).blur(24).toBuffer();
const done = await sharp(withPlate).composite([{ input: mid, left: Math.round((W - pw) / 2), top: Math.round((H - ph) / 2) }]).toBuffer();
// v8: two halves (left, right), so each file stays under the 120 KB limit at the sharper width
const hash = createHash("sha1");
let ka = 0, kw = 0;
for (const i of [0, 1]) {
  const half = sharp(done).extract({ left: (i * W) / 2, top: 0, width: W / 2, height: H });
  const avif = await half.clone().avif({ quality: 29, effort: 6 }).toBuffer();
  const webp = await half.clone().webp({ quality: 40, effort: 6 }).toBuffer();
  writeFileSync(`public/world/outer-${i}.avif`, avif);
  writeFileSync(`public/world/outer-${i}.webp`, webp);
  hash.update(avif).update(webp);
  ka += avif.length; kw += webp.length;
  console.log(`half ${i}: avif ${(avif.length / 1024).toFixed(1)} KB, webp ${(webp.length / 1024).toFixed(1)} KB`);
}
const v = hash.digest("hex").slice(0, 8);
writeFileSync("src/lib/world-outer.json", JSON.stringify({ w: +w.toFixed(1), h: +h.toFixed(1), cx: PLATE.cx, cy: PLATE.cy, v }, null, 2) + String.fromCharCode(10));
console.log(`outer ${w.toFixed(0)}x${h.toFixed(0)} units, avif ${(ka / 1024).toFixed(1)} KB, webp ${(kw / 1024).toFixed(1)} KB`);
