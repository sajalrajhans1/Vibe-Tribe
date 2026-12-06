// Districts 3–5 (v15): a review sheet of repainted crops next to their inputs (input left, output right).
// Usage: node scripts/dn-sheet.mjs <out.jpg> <id[:outfile]>...   e.g. d3-2:edge-out-d3-2.v2.png
import sharp from "sharp";
const [dst, ...ids] = process.argv.slice(2);
const tiles = [];
for (const [i, spec] of ids.entries()) {
  const [id, outFile = `edge-out-${id}.png`] = spec.split(":");
  for (const [j, f] of [`edge-in-${id}.jpg`, outFile].entries())
    tiles.push({ input: await sharp(`design/raw3/${f}`).resize(640, 360, { fit: "fill" }).toBuffer(), left: j * 640, top: i * 360 });
}
await sharp({ create: { width: 1280, height: 360 * ids.length, channels: 3, background: "#000" } }).composite(tiles).jpeg({ quality: 78 }).toFile(dst);
