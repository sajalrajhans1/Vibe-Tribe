// Turns a room render on a plain white background into a transparent, trimmed PNG.
// Background pixels connected to the image border become transparent; the soft grey
// ground shadow is kept as a translucent black shadow so rooms sit naturally on the map.
// Usage: node scripts/process-room.mjs <input.png> <output.png>
import sharp from "sharp";

const [, , input, output, lightArg] = process.argv;
// Pass "green" instead of a number for renders made on a chroma-key green background
// (use it for white or very pale buildings that a white background would swallow).
const GREEN = lightArg === "green";
const LIGHT = GREEN ? 999 : Number(lightArg || 168); // pale pixels brighter than this count as background
if (!input || !output) {
  console.error("usage: node scripts/process-room.mjs <input> <output>");
  process.exit(1);
}

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const px = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];

// "darkness" of a near-neutral pixel; background is white (≈0), shadows are light grey.
const neutralDark = (i) => {
  const [r, g, b] = px(i);
  if (GREEN) return g > 50 && g - Math.max(r, b) > Math.max(40, g * 0.55) ? 0 : -1; // key colour and its shadows
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  if (chroma > 38) return -1;
  return 255 - Math.min(r, g, b);
};

const BG_MAX = 88; // how dark a neutral pixel may be and still count as background/shadow
const isBg = new Uint8Array(w * h);
const stack = [];
for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
while (stack.length) {
  const i = stack.pop();
  if (isBg[i]) continue;
  const d = neutralDark(i);
  const light = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) > LIGHT; // pale tinted shadow
  if (!light && (d < 0 || d > BG_MAX)) continue;
  isBg[i] = 1;
  const x = i % w, y = (i / w) | 0;
  if (x > 0) stack.push(i - 1);
  if (x < w - 1) stack.push(i + 1);
  if (y > 0) stack.push(i - w);
  if (y < h - 1) stack.push(i + w);
}

const out = Buffer.alloc(w * h * 4);
for (let i = 0; i < w * h; i++) {
  if (isBg[i]) {
    // background and baked shadows are dropped; the map draws one consistent shadow per tile
    out[i * 4 + 3] = 0;
  } else {
    out[i * 4] = data[i * 4]; out[i * 4 + 1] = data[i * 4 + 1]; out[i * 4 + 2] = data[i * 4 + 2]; out[i * 4 + 3] = 255;
    if (GREEN) {
      // remove green spill on edges next to the key colour
      const [r, g, b] = px(i);
      if (g > Math.max(r, b)) out[i * 4 + 1] = Math.max(r, b);
    }
  }
}

const res = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
  .trim({ threshold: 1 })
  .png({ compressionLevel: 9 })
  .toFile(output);
const offX = -(res.trimOffsetLeft || 0), offY = -(res.trimOffsetTop || 0);

// Report the solid (object) bounds so the map can anchor the slab on its tile.
let minX = w, maxX = 0, maxY = 0, minY = h;
for (let i = 0; i < w * h; i++) if (!isBg[i]) {
  const x = i % w, y = (i / w) | 0;
  if (x < minX) minX = x; if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (y < minY) minY = y;
}
// y of the slab's left/right corners: topmost solid pixel in the outer 1.5% columns
const band = Math.max(3, Math.round((maxX - minX) * 0.015));
let lY = h, rY = h;
for (let i = 0; i < w * h; i++) if (!isBg[i]) {
  const x = i % w, y = (i / w) | 0;
  if (x <= minX + band && y < lY) lY = y;
  if (x >= maxX - band && y < rY) rY = y;
}
// All numbers are in the output PNG's pixel space.
console.log(JSON.stringify({
  w: res.width, h: res.height,
  left: minX - offX, right: maxX - offX, bottom: maxY - offY, top: minY - offY,
  cornerY: Math.round((lY + rY) / 2) - offY,
}));
