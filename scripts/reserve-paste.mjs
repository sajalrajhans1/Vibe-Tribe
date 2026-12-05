// A18 (v5): pastes the painted gardens (design/raw3/reserve-out-<i>.png) back onto the spare pads of the plate, in a
// feathered ellipse around each pad and tone-matched to the plate around it, so no empty white pad is left that no
// building or building site stands on. Usage: node scripts/reserve-paste.mjs [design/raw3/plate-v5b.png]
import sharp from "sharp";
import { readFileSync } from "node:fs";

const { src, crops } = JSON.parse(readFileSync("design/raw3/reserve-crops.json", "utf8"));
const dst = process.argv[2] ?? "design/raw3/plate-v5b.png";
const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = base.info.width, C = base.info.channels;
const plate = base.data;
const RX = 178, RY = 96, FEATHER = 26;
const prev = [];
for (const c of crops) {
  const gen = await sharp(`design/raw3/reserve-out-${c.i}.png`).removeAlpha().resize(c.w, c.h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  const cx = c.px - c.left, cy = c.py - c.top;
  const d = (x, y) => Math.hypot((x - cx) / RX, (y - cy) / RY);
  // match the painted tone to the plate on a ring just outside the pasted area
  const sumO = [0, 0, 0], sumG = [0, 0, 0];
  let n = 0;
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const k = d(x, y);
    if (k < 1.25 || k > 1.7) continue;
    const o = ((c.top + y) * W + c.left + x) * C, g = (y * c.w + x) * 3;
    for (let ch = 0; ch < 3; ch++) { sumO[ch] += plate[o + ch]; sumG[ch] += gen[g + ch]; }
    n++;
  }
  const gain = sumO.map((v, ch) => Math.min(1.12, Math.max(0.88, v / sumG[ch])));
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const k = d(x, y);
    const t = Math.min(1, Math.max(0, ((k - 1) * RX) / FEATHER));
    const a = 1 - t * t * (3 - 2 * t);
    if (a <= 0) continue;
    const o = ((c.top + y) * W + c.left + x) * C, g = (y * c.w + x) * 3;
    for (let ch = 0; ch < 3; ch++) plate[o + ch] = Math.round(plate[o + ch] * (1 - a) + Math.min(255, gen[g + ch] * gain[ch]) * a);
  }
  console.log(`reserve ${c.i}: gain ${gain.map((v) => v.toFixed(3)).join(",")} (${n} ring px)`);
  prev.push({ c, cx, cy });
}
await sharp(plate, { raw: base.info }).png().toFile(dst);
// before/after previews of each pasted pad
const tiles = [];
for (const [k, p] of prev.entries()) {
  const box = { left: p.c.left, top: p.c.top, width: p.c.w, height: p.c.h };
  tiles.push({ input: await sharp(src).extract(box).resize(480, 320).toBuffer(), left: 0, top: k * 320 });
  tiles.push({ input: await sharp(dst).extract(box).resize(480, 320).toBuffer(), left: 480, top: k * 320 });
}
await sharp({ create: { width: 960, height: 1280, channels: 3, background: "#000" } }).composite(tiles).jpeg({ quality: 80 }).toFile(`${process.env.TEMP}/vt/reserve-ba.jpg`);
console.log(`wrote ${dst}`);
