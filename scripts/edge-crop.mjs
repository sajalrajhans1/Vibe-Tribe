// A21 (v6): crops the plate's left edge (the river) and top-right corner (the sea) at 2x, so the image model can
// paint them over as more city. scripts/edge-paste.mjs puts them back. Usage: node scripts/edge-crop.mjs [plate]
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const src = process.argv[2] ?? "design/raw3/plate-v5b.png";
// plate px (2752 x 1536); each crop has an aspect ratio the model can paint (3:4 and 16:9)
const crops = [
  { id: "left-top", left: 0, top: 0, w: 576, h: 768 },
  { id: "left-bottom", left: 0, top: 768, w: 576, h: 768 },
  { id: "sea", left: 1528, top: 0, w: 1224, h: 688 },
];
for (const c of crops)
  await sharp(src).extract({ left: c.left, top: c.top, width: c.w, height: c.h })
    .resize(c.w * 2, c.h * 2, { kernel: "lanczos3" }).png().toFile(`design/raw3/edge-in-${c.id}.png`);
writeFileSync("design/raw3/edge-crops.json", JSON.stringify({ src, crops }, null, 2));
console.log("ok");
