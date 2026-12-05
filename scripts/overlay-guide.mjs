// QA: draws the guide's compound outlines over a painted plate so misalignment shows.
// Usage: node scripts/overlay-guide.mjs design/raw3/plate.png out.jpg
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { GEN, S, toPx, grid } from "./world-geom.mjs";
const LOTS = JSON.parse(readFileSync("src/lib/lots.json", "utf8"));
const P = (p) => toPx(p).map((v) => v.toFixed(1)).join(",");
const polys = LOTS.map(([x, y]) => {
  const cx = x + 0.5, cy = y + 0.5, h = 0.75;
  return `<polygon points="${[grid(cx - h, cy - h), grid(cx + h, cy - h), grid(cx + h, cy + h), grid(cx - h, cy + h)].map(P).join(" ")}" fill="none" stroke="#ff2a6d" stroke-width="3"/>`;
});
polys.push(`<polygon points="${[grid(0, 0), grid(2, 0), grid(2, 2), grid(0, 2)].map(P).join(" ")}" fill="none" stroke="#00e5ff" stroke-width="3"/>`);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${GEN.w}" height="${GEN.h}">${polys.join("")}</svg>`;
const full = await sharp(process.argv[2]).composite([{ input: Buffer.from(svg) }]).png().toBuffer();
await sharp(full).resize(1800).jpeg({ quality: 80 }).toFile(process.argv[3]);
