// A22 (v7): builds the outpaint input for the outer city: the finished plate shrunk into the middle of a 16:9 canvas
// with an empty grey border, so the image model paints a wider city (and a bay) around it.
// Usage: node scripts/outer-crop.mjs [design/raw3/plate-v6.png]
import sharp from "sharp";
const src = process.argv[2] ?? "design/raw3/plate-v6.png";
export const OUTER_K = 0.62; // the plate's share of the outer canvas width
const W = 2752, H = 1536, w = Math.round(W * OUTER_K), h = Math.round(H * OUTER_K);
const mid = await sharp(src).resize(w, h, { kernel: "lanczos3" }).toBuffer();
await sharp({ create: { width: W, height: H, channels: 3, background: "#a4a8ab" } })
  .composite([{ input: mid, left: Math.round((W - w) / 2), top: Math.round((H - h) / 2) }])
  .jpeg({ quality: 88 }).toFile(process.argv[3] ?? "design/raw3/outer-in.jpg");
console.log(`outer-in.jpg: plate ${w}x${h} at ${(W - w) / 2},${(H - h) / 2}`);
