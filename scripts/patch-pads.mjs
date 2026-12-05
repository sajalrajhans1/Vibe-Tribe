// Copies one painted compound onto lots the plate painted as plain lawn (same shape and light everywhere).
// Usage: node scripts/patch-pads.mjs in.png out.png srcX,srcY dstX,dstY [dstX,dstY ...]
import sharp from "sharp";
import { GEN, toPx, grid } from "./world-geom.mjs";
const [, , IN, OUT, src, ...dsts] = process.argv;
const cell = (s) => s.split(",").map(Number);
const H = 0.8; // compound half-size in cells (0.75) plus its hedge
const corners = ([x, y]) => [[x + 0.5 - H, y + 0.5 - H], [x + 0.5 + H, y + 0.5 - H], [x + 0.5 + H, y + 0.5 + H], [x + 0.5 - H, y + 0.5 + H]].map(([i, j]) => toPx(grid(i, j)));
const s = cell(src);
const sp = corners(s);
const l = Math.floor(Math.min(...sp.map((p) => p[0]))) - 4, t = Math.floor(Math.min(...sp.map((p) => p[1]))) - 4;
const r = Math.ceil(Math.max(...sp.map((p) => p[0]))) + 4, b = Math.ceil(Math.max(...sp.map((p) => p[1]))) + 4;
const w = r - l, h = b - t;
const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><filter id="f"><feGaussianBlur stdDeviation="1.2"/></filter>
<polygon filter="url(#f)" fill="#fff" points="${sp.map(([x, y]) => `${(x - l).toFixed(1)},${(y - t).toFixed(1)}`).join(" ")}"/></svg>`;
const patch = await sharp(IN).extract({ left: l, top: t, width: w, height: h }).ensureAlpha()
  .composite([{ input: Buffer.from(mask), blend: "dest-in" }]).png().toBuffer();
const comps = dsts.map(cell).map((d) => {
  const [dx, dy] = toPx(grid(d[0] + 0.5 - H, d[1] + 0.5 - H)), [sx, sy] = sp[0];
  return { input: patch, left: Math.round(l + dx - sx), top: Math.round(t + dy - sy) };
});
await sharp(IN).composite(comps).png().toFile(OUT);
console.log(`copied lot ${src} onto ${dsts.join(" ")} (${w}x${h}px patch, GEN ${GEN.w}x${GEN.h})`);
