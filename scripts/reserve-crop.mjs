// A18 (v5): crops the four spare (reserve) pads out of the painted plate at 2x, so the image model can paint each
// one as a finished garden. Then scripts/reserve-paste.mjs puts them back. Writes design/raw3/reserve-in-<i>.png
// and reserve-crops.json. Usage: node scripts/reserve-crop.mjs [design/raw3/plate-v5a.png]
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
import { PLATE, S } from "./world-geom.mjs";

const src = process.argv[2] ?? "design/raw3/plate-v5a.png";
const META = JSON.parse(readFileSync("src/lib/lots-meta.json", "utf8"));
const meta = await sharp(src).metadata();
const CW = 672, CH = 448;
const out = [];
META.reserve.forEach(([gx, gy], i) => {
  const x = (gx - gy) * 180, y = (gx + gy + 1) * 90;
  const px = (x - (PLATE.cx - PLATE.w / 2)) * S, py = (y - (PLATE.cy - PLATE.h / 2)) * S;
  const left = Math.round(Math.min(meta.width - CW, Math.max(0, px - CW / 2)));
  const top = Math.round(Math.min(meta.height - CH, Math.max(0, py - CH / 2)));
  out.push({ i, lot: [gx, gy], px, py, left, top, w: CW, h: CH });
});
for (const c of out) {
  await sharp(src).extract({ left: c.left, top: c.top, width: c.w, height: c.h })
    .resize(c.w * 2, c.h * 2, { kernel: "lanczos3" }).png().toFile(`design/raw3/reserve-in-${c.i}.png`);
}
writeFileSync("design/raw3/reserve-crops.json", JSON.stringify({ src, crops: out }, null, 2));
console.log(out.map((c) => `${c.i}: lot ${c.lot} pad at (${c.px.toFixed(0)},${c.py.toFixed(0)}) crop ${c.left},${c.top}`).join("\n"));
