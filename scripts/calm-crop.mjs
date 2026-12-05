// A23 (v8): crops the plate into four overlapping 16:9 quarters at 2x, so the image model can thin out the filler
// buildings in each (it ignores that on the whole plate). scripts/edge-paste.mjs pastes them back (calm-crops.json).
// Usage: node scripts/calm-crop.mjs [design/raw3/plate-v6.png] [id prefix, default calm]
import sharp from "sharp";
import { writeFileSync } from "node:fs";
const src = process.argv[2] ?? "design/raw3/plate-v6.png";
const W = 1504, H = 846;
const ID = process.argv[3] ?? "calm";
const crops = [];
for (const [i, left, top] of [[0, 0, 0], [1, 2752 - W, 0], [2, 0, 1536 - H], [3, 2752 - W, 1536 - H]]) {
  crops.push({ id: `${ID}-${i}`, left, top, w: W, h: H, full: true });
  await sharp(src).extract({ left, top, width: W, height: H }).resize(W * 2, H * 2, { kernel: "lanczos3" })
    .jpeg({ quality: 90 }).toFile(`design/raw3/edge-in-${ID}-${i}.jpg`);
}
writeFileSync(`design/raw3/${ID}-crops.json`, JSON.stringify({ src, crops }, null, 2));
console.log("ok");
