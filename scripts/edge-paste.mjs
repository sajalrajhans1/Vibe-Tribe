// A21 (v6): pastes the repainted edges (design/raw3/edge-out-<id>.png, from scripts/edge-crop.mjs) back onto the
// plate, only where the river, its forest and the sea were (src/lib/world-shapes.json, widened over the banks and
// the beach), feathered at the crop edges, and never over a building pad. Usage: node scripts/edge-paste.mjs [out]
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { S, toPx } from "./world-geom.mjs";

// usage: node scripts/edge-paste.mjs [crops.json] [out]; the seam pass (edge-seam.json) bridges the two left crops
const { src, crops } = JSON.parse(readFileSync(process.argv[2] ?? "design/raw3/edge-crops.json", "utf8"));
const dst = process.argv[3] ?? "design/raw3/plate-v6.png";
const SHAPES = JSON.parse(readFileSync("src/lib/world-shapes.json", "utf8"));
const META = JSON.parse(readFileSync("src/lib/lots-meta.json", "utf8"));
const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = base.info;
const plate = base.data;

// where to repaint: everything left of the river's far bank, and the sea with its beach and boardwalk
const pts = (p) => p.map((q) => toPx(q).map((v) => v.toFixed(1)).join(",")).join(" ");
const bank = SHAPES.river.map(([x, y]) => [x + 260, y]);
const riverPoly = [[-2600, -1400], ...bank, [-2600, 1700]];
const pads = [...Object.values(META.brands), ...META.open, ...META.reserve].map(([gx, gy]) => {
  const x = (gx - gy) * 180, y = (gx + gy + 1) * 90, hw = 256 * 1.22, hh = 128 * 1.22;
  return pts([[x, y - hh], [x + hw, y], [x, y + hh], [x - hw, y]]);
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/>` +
  `<filter id="b"><feGaussianBlur stdDeviation="${(40 * S).toFixed(1)}"/></filter><g filter="url(#b)">` +
  `<polygon points="${pts(riverPoly)}" fill="#fff"/>` +
  `<polygon points="${pts(SHAPES.sea)}" fill="#fff" stroke="#fff" stroke-width="${(420 * S).toFixed(1)}" stroke-linejoin="round"/>` +
  pads.map((d) => `<polygon points="${d}" fill="#000"/>`).join("") + `</g></svg>`;
const mask = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
// v8 "full" crops (calm-crop.mjs) repaint everything except the pads and the plaza's foundation
const plaza = pts([[0, 180 - 360], [700, 180], [0, 180 + 360], [-700, 180]]);
const svgFull = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>` +
  `<filter id="b"><feGaussianBlur stdDeviation="${(30 * S).toFixed(1)}"/></filter><g filter="url(#b)">` +
  [...pads, plaza].map((d) => `<polygon points="${d}" fill="#000"/>`).join("") + `</g></svg>`;
const maskFull = await sharp(Buffer.from(svgFull)).greyscale().raw().toBuffer();

for (const c of crops) {
  const FEATHER = c.full ? 96 : 48;
  const M = c.full ? maskFull : mask;
  const gen = await sharp(`design/raw3/edge-out-${c.id}.png`).removeAlpha().resize(c.w, c.h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  // feather only the crop edges that lie inside the plate
  const edge = (x, y) => {
    let d = Infinity;
    if (c.left > 0) d = Math.min(d, x);
    if (c.top > 0 && !c.hardTop) d = Math.min(d, y);
    if (c.left + c.w < W) d = Math.min(d, c.w - 1 - x);
    if (c.top + c.h < H) d = Math.min(d, c.h - 1 - y);
    const t = Math.min(1, d / FEATHER);
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const P = (c.top + y) * W + c.left + x;
    const a = (M[P] / 255) * edge(x, y);
    if (a <= 0) continue;
    const o = P * 3, g = (y * c.w + x) * 3;
    for (let ch = 0; ch < 3; ch++) plate[o + ch] = Math.round(plate[o + ch] * (1 - a) + gen[g + ch] * a);
  }
}
await sharp(plate, { raw: base.info }).png().toFile(dst);
await sharp(dst).resize(1376).jpeg({ quality: 82 }).toFile(`${process.env.TEMP}/vt/plate-v6.jpg`);
console.log(`wrote ${dst}`);
