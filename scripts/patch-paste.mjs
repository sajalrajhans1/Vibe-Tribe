// A28 (v13): pastes small Skycastle repaints (design/raw3/edge-out-<id>.png, made from 640 x 360 plate crops at 3x)
// back onto the plate with a feathered edge, never over a real lot's pad or the plaza.
// Usage: node scripts/patch-paste.mjs <src.png> <dst.png> <id>:<left>:<top> [...]
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { S, toPx } from "./world-geom.mjs";

const [src, dst, ...patches] = process.argv.slice(2);
const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = base.info;
const plate = base.data;

// protect every lot pad and the plaza
const LOTS = JSON.parse(readFileSync("src/lib/lots.json", "utf8"));
const pts = (p) => p.map((q) => toPx(q).map((v) => v.toFixed(1)).join(",")).join(" ");
const pads = LOTS.map(([gx, gy]) => {
  const x = (gx - gy) * 180, y = (gx + gy + 1) * 90, hw = 256 * 1.3, hh = 128 * 1.3;
  return pts([[x, y - hh], [x + hw, y], [x, y + hh], [x - hw, y]]);
});
const plaza = pts([[0, 180 - 380], [740, 180], [0, 180 + 380], [-740, 180]]);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>` +
  `<filter id="b"><feGaussianBlur stdDeviation="${(24 * S).toFixed(1)}"/></filter><g filter="url(#b)">` +
  [...pads, plaza].map((d) => `<polygon points="${d}" fill="#000"/>`).join("") + `</g></svg>`;
const keep = await sharp(Buffer.from(svg)).greyscale().extractChannel(0).raw().toBuffer();

for (const p of patches) {
  const [id, l, t] = p.split(":");
  const left = +l, top = +t, w = 640, h = 360, F = 60;
  const gen = await sharp(`design/raw3/edge-out-${id}.png`).removeAlpha().resize(w, h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // feather only the crop sides that lie inside the plate
    let d = Infinity;
    if (left > 0) d = Math.min(d, x);
    if (top > 0) d = Math.min(d, y);
    if (left + w < W) d = Math.min(d, w - 1 - x);
    if (top + h < H) d = Math.min(d, h - 1 - y);
    const e = Math.min(1, d / F), P = (top + y) * W + left + x;
    const a = e * e * (3 - 2 * e) * (keep[P] / 255);
    if (a <= 0) continue;
    for (let c = 0; c < 3; c++) plate[P * 3 + c] = Math.round(plate[P * 3 + c] * (1 - a) + gen[(y * w + x) * 3 + c] * a);
  }
  console.log(`${id}: pasted at ${left},${top}`);
}
await sharp(plate, { raw: base.info }).png().toFile(dst);
console.log(`wrote ${dst}`);
