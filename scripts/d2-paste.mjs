// District 2 (v14): pastes the repainted ring crops (design/raw3/edge-out-d2-<i>.png, from scripts/d2-guide.mjs) onto
// the base canvas. Plate 1 stays as it is (fading into the new paint over its outer band), except around the
// district-2 lots that reach into it; the plaza and every district-1 lot are never touched.
// Usage: node scripts/d2-paste.mjs [design/raw3/d2-crops.json] [design/raw3/plate-d2.png]
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { D2_LOTS, D2PX, P1_AT, cell, d2Px } from "./d2-geom.mjs";
import { GEN, S } from "./world-geom.mjs";
sharp.cache(false);
const { src, crops } = JSON.parse(readFileSync(process.argv[2] ?? "design/raw3/d2-crops.json", "utf8"));
const dst = process.argv[3] ?? "design/raw3/plate-d2.png";
const W = D2PX.w, H = D2PX.h;
const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const out = base.data;

// where the new paint may go (white): outside plate 1 (ramped in over its outer band) and around the district-2 lots
const META = JSON.parse(readFileSync("src/lib/lots-meta.json", "utf8"));
const L1 = [...Object.values(META.brands), ...META.open];
const [px0, py0] = P1_AT, BAND = 150;
const ell = (l, rx, ry, fill) => { const [cx, cy] = d2Px(cell(l)); return `<ellipse cx="${cx}" cy="${cy}" rx="${rx * S}" ry="${ry * S}" fill="${fill}"/>`; };
const pts = (p) => p.map((q) => d2Px(q).map((v) => v.toFixed(1)).join(",")).join(" ");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>` +
  `<filter id="b"><feGaussianBlur stdDeviation="${BAND / 2.5}"/></filter><g filter="url(#b)">` +
  `<rect x="${px0 + BAND}" y="${py0 + BAND * 0.6}" width="${GEN.w - 2 * BAND}" height="${GEN.h - 1.2 * BAND}" fill="#000"/>` +
  D2_LOTS.map((l) => ell(l, 560, 290, "#fff")).join("") +
  L1.map((l) => ell(l, 470, 240, "#000")).join("") +
  `<polygon points="${pts([[0, 180 - 560], [1100, 180], [0, 180 + 560], [-1100, 180]])}" fill="#000"/>` +
  `</g></svg>`;
const mask = await sharp(Buffer.from(svg)).greyscale().extractChannel(0).raw().toBuffer();

for (const c of crops) {
  const F = 110;
  const gen = await sharp(`design/raw3/edge-out-${c.id}.png`).removeAlpha().resize(c.w, c.h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    let d = Infinity;
    if (c.left > 0) d = Math.min(d, x);
    if (c.top > 0) d = Math.min(d, y);
    if (c.left + c.w < W) d = Math.min(d, c.w - 1 - x);
    if (c.top + c.h < H) d = Math.min(d, c.h - 1 - y);
    const e = Math.min(1, d / F), P = (c.top + y) * W + c.left + x;
    const a = e * e * (3 - 2 * e) * (mask[P] / 255);
    if (a <= 0) continue;
    for (let k = 0; k < 3; k++) out[P * 3 + k] = Math.round(out[P * 3 + k] * (1 - a) + gen[(y * c.w + x) * 3 + k] * a);
  }
  console.log(`${c.id}: pasted`);
}
await sharp(out, { raw: base.info }).png().toFile(dst);
await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).resize(1032).png().toFile("design/raw3/d2-mask.png");
console.log(`wrote ${dst}`);
