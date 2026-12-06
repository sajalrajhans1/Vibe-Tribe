// Districts 3–5 (v15): pastes the repainted crops (design/raw3/edge-out-d<n>-<i>.png, from scripts/dn-prep.mjs)
// onto district n's canvas. Plate n-1 stays as it is inside its park (fading into the new paint at the park's edge);
// every older lot is protected; the new paint covers the lawn ring, the new lots and the city beyond.
// Usage: node scripts/dn-paste.mjs <3|4|5>   → design/raw3/plate-d<n>.png
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { S } from "./world-geom.mjs";
import { cell, lotsMeta, lotsUpTo, parkOf, plateOf, toPxOf } from "./dn-geom.mjs";
sharp.cache(false);

const n = Number(process.argv[2]);
if (!(n >= 3 && n <= 5)) throw new Error("usage: node scripts/dn-paste.mjs <3|4|5>");
const P = plateOf(n), Q = plateOf(n - 1), px = toPxOf(P), W = P.px.w, H = P.px.h;
const { src, crops } = JSON.parse(readFileSync(`design/raw3/d${n}-crops.json`, "utf8"));
const meta = lotsMeta();
const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const out = base.data;

const ell = ([x, y], a, b, fill) => { const [cx, cy] = px([x, y]); return `<ellipse cx="${cx}" cy="${cy}" rx="${a * S}" ry="${b * S}" fill="${fill}"/>`; };
const park = parkOf(Q);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>` +
  `<filter id="b"><feGaussianBlur stdDeviation="60"/></filter><g filter="url(#b)">` +
  ell([park.cx, park.cy], park.a - 120, park.b - 60, "#000") +
  meta[`d${n}`].map((l) => ell(cell(l), 560, 290, "#fff")).join("") +
  lotsUpTo(n - 1, meta).map((l) => ell(cell(l), 470, 240, "#000")).join("") +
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
    const e = Math.min(1, d / F), P2 = (c.top + y) * W + c.left + x;
    const a = e * e * (3 - 2 * e) * (mask[P2] / 255);
    if (a <= 0) continue;
    for (let k = 0; k < 3; k++) out[P2 * 3 + k] = Math.round(out[P2 * 3 + k] * (1 - a) + gen[(y * c.w + x) * 3 + k] * a);
  }
  console.log(`${c.id}: pasted`);
}
const dst = `design/raw3/plate-d${n}.png`;
await sharp(out, { raw: base.info }).png().toFile(dst);
await sharp(out, { raw: base.info }).resize(1600).jpeg({ quality: 80 }).toFile(`design/raw3/plate-d${n}-small.jpg`);
console.log(`wrote ${dst}`);
