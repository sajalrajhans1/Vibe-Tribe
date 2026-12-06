// District 2 (v14): marks each district-2 lot on the base canvas (scripts/d2-base.mjs) as a mown lawn diamond inside a
// round hedge ring, then cuts the canvas into eight overlapping 16:9 crops at 2x around the middle for the image
// model (the middle crop is plate 1, which stays as it is). scripts/d2-paste.mjs pastes the results back.
// Usage: node scripts/d2-guide.mjs [design/raw3/d2-base.png]
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { D2PX, D2_LOTS, cell, d2Px } from "./d2-geom.mjs";
import { S } from "./world-geom.mjs";
const src = process.argv[2] ?? "design/raw3/d2-base.png";
const pts = (p) => p.map((q) => d2Px(q).map((v) => v.toFixed(1)).join(",")).join(" ");
const marks = D2_LOTS.map((l) => {
  const [x, y] = cell(l), hw = 300, hh = 150, [cx, cy] = d2Px([x, y]);
  return `<ellipse cx="${cx}" cy="${cy}" rx="${(370 * S).toFixed(1)}" ry="${(185 * S).toFixed(1)}" fill="#7fae55" stroke="#2f5a26" stroke-width="${(34 * S).toFixed(1)}"/>` +
    `<polygon points="${pts([[x, y - hh], [x + hw, y], [x, y + hh], [x - hw, y]])}" fill="#a9d06f" stroke="#e9e2cf" stroke-width="${(10 * S).toFixed(1)}"/>`;
}).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${D2PX.w}" height="${D2PX.h}">${marks}</svg>`;
const guide = await sharp(src).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
await sharp(guide).toFile("design/raw3/d2-guide.png");
const W = 1504, H = 846, xs = [0, Math.round((D2PX.w - W) / 2), D2PX.w - W], ys = [0, Math.round((D2PX.h - H) / 2), D2PX.h - H];
const crops = [];
let i = 0;
for (const top of ys) for (const left of xs) {
  if (left === xs[1] && top === ys[1]) continue;
  const id = `d2-${i++}`;
  crops.push({ id, left, top, w: W, h: H });
  await sharp(guide).extract({ left, top, width: W, height: H }).resize(W * 2, H * 2, { kernel: "lanczos3" }).jpeg({ quality: 90 }).toFile(`design/raw3/edge-in-${id}.jpg`);
}
writeFileSync("design/raw3/d2-crops.json", JSON.stringify({ src, crops }, null, 2));
console.log(`wrote d2-guide.png and ${crops.length} crops`);
