// District 2 (v14): pastes a small repaint (design/raw3/edge-out-<id>.png, made from a crop of the district-2 plate)
// back over the middle of its crop with a soft oval edge, e.g. to finish a plot the ring pass left flat.
// Usage: node scripts/d2-patch.mjs <src.png> <dst.png> <id>:<left>:<top>:<w>:<h> [...]
import sharp from "sharp";
sharp.cache(false);
const [src, dst, ...patches] = process.argv.slice(2);
const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = base.info.width, out = base.data;
for (const p of patches) {
  const [id, l, t, w, h] = p.split(":");
  const left = +l, top = +t, cw = +w, ch = +h;
  const gen = await sharp(`design/raw3/edge-out-${id}.png`).removeAlpha().resize(cw, ch, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const d = Math.hypot((x - cw / 2) / (cw / 2), (y - ch / 2) / (ch / 2)); // 0 in the middle, 1 at the crop edge
    const e = Math.min(1, Math.max(0, (0.95 - d) / 0.25)), a = e * e * (3 - 2 * e);
    if (a <= 0) continue;
    const P = (top + y) * W + left + x;
    for (let k = 0; k < 3; k++) out[P * 3 + k] = Math.round(out[P * 3 + k] * (1 - a) + gen[(y * cw + x) * 3 + k] * a);
  }
  console.log(`${id}: pasted at ${left},${top}`);
}
await sharp(out, { raw: base.info }).png().toFile(dst);
console.log(`wrote ${dst}`);
