// v16: cuts the Skycastle sheets in design/raw16 into public/ui assets (WebP, each well under 120 KB):
//   app-1..16.webp (macOS-style icon tiles, labels dropped), av-1..16.webp (preset avatars), banner-1..6.webp,
//   onboard.webp (the 50/50 sign-in image) and the favicons (app/icon.png, app/apple-icon.png from tile 1).
// Usage: node scripts/cut-v16.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";
mkdirSync("public/ui", { recursive: true });

/** Runs of "ink" (not near-white) along one axis: [start, end) pairs at least `min` long. */
function runs(prof, min) {
  const out = [];
  let s = -1;
  prof.forEach((v, i) => {
    if (v && s < 0) s = i;
    if (!v && s >= 0) { if (i - s >= min) out.push([s, i]); s = -1; }
  });
  if (s >= 0 && prof.length - s >= min) out.push([s, prof.length]);
  return out;
}
async function grid(file, minRun, cols) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const ink = (x, y) => { const p = (y * W + x) * 3; return data[p] < 236 || data[p + 1] < 236 || data[p + 2] < 236; };
  const rowsP = Array.from({ length: H }, (_, y) => { let n = 0; for (let x = 0; x < W; x += 2) if (ink(x, y)) n++; return n > W * 0.02; });
  return { W, H, ink, rows: runs(rowsP, minRun), colsFor: (y0, y1) => runs(Array.from({ length: W }, (_, x) => { let n = 0; for (let y = y0; y < y1; y += 2) if (ink(x, y)) n++; return n > (y1 - y0) * 0.05; }), minRun).slice(0, cols) };
}

// icons: each row of tiles is followed by a row of label text (shorter runs), so keep only tall runs.
// v16.1: each tile is trimmed to its own edge (the sheet's soft grey shadow is left behind) and masked to a macOS
// squircle with real transparency, so it reads as an app icon rather than a square cut out of a white page; the
// shadow is drawn in CSS instead.
{
  const g = await grid("design/raw16/icons.png", 40, 4);
  const tall = g.rows.filter(([a, b]) => b - a > g.H * 0.1);
  const { data, info } = await sharp("design/raw16/icons.png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const dark = (x, y) => { const q = (y * W + x) * 3; return Math.min(data[q], data[q + 1], data[q + 2]) < 200; };
  const boxes = [];
  for (const [y0, y1] of tall) for (const [x0, x1] of g.colsFor(y0, y1)) {
    const w = x1 - x0, y2 = y0 + w;
    // the tile's strong colour (not the pale shadow) along its middle row and column
    const midY = Math.round((y0 + y2) / 2), midX = Math.round((x0 + x1) / 2);
    let l = x0, r = x1 - 1, t = y0, bt = y2 - 1;
    while (l < r && !dark(l, midY)) l++;
    while (r > l && !dark(r, midY)) r--;
    while (t < bt && !dark(midX, t)) t++;
    while (bt > t && !dark(midX, bt)) bt--;
    boxes.push({ x0, y0, w, tight: { l, r, t, bt } });
  }
  // a white tile (the calendar) has no strong edge: give it the typical inset of the others
  const insets = boxes.map((b) => (b.tight.l - b.x0) / b.w).filter((v) => v > 0.005 && v < 0.12).sort((a, b) => a - b);
  const typical = insets[Math.floor(insets.length / 2)] ?? 0.04;
  const R = 160, rx = R * 0.225;
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${R}" height="${R}"><rect width="${R}" height="${R}" rx="${rx}" ry="${rx}" fill="#fff"/></svg>`);
  let k = 0;
  for (const b of boxes) {
    k++;
    let { l, r, t, bt } = b.tight;
    const side = Math.max(r - l, bt - t);
    const q = (Math.round(b.y0 + b.w * 0.88) * W + Math.round(b.x0 + b.w * 0.2)) * 3;
    const whiteTile = Math.min(data[q], data[q + 1], data[q + 2]) > 225 || boxes.indexOf(b) === 6; // tile 7 (calendar) is white
    if (whiteTile || side < b.w * 0.8 || side > b.w) { const i = Math.round(b.w * typical); l = b.x0 + i; t = b.y0 + i; r = b.x0 + b.w - i; bt = b.y0 + b.w - i; }
    const s2 = Math.round(Math.min(r - l, bt - t) * 0.985); // a hair inside the edge, so no halo shows
    const box = { left: Math.round((l + r - s2) / 2), top: Math.round((t + bt - s2) / 2), width: s2, height: s2 };
    const tile = await sharp("design/raw16/icons.png").extract(box).resize(R, R).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    await sharp(tile).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/ui/app-${k}.webp`);
    if (k === 1) {
      await sharp(tile).resize(192, 192).png().toFile("src/app/icon.png");
      await sharp("design/raw16/icons.png").extract(box).resize(180, 180).png().toFile("src/app/apple-icon.png");
    }
  }
  console.log("icons", k, "typical inset", typical.toFixed(3));
}
// avatars: 16 circles; cut each as a square and mask it round
{
  const g = await grid("design/raw16/avatars.png", 60, 4);
  let k = 0;
  const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><circle cx="80" cy="80" r="80" fill="#fff"/></svg>`);
  for (const [y0, y1] of g.rows) for (const [x0, x1] of g.colsFor(y0, y1)) {
    k++;
    const s = Math.min(x1 - x0, y1 - y0) - 6;
    const box = { left: Math.round((x0 + x1 - s) / 2), top: Math.round((y0 + y1 - s) / 2), width: s, height: s };
    await sharp("design/raw16/avatars.png").extract(box).resize(160, 160).composite([{ input: circle, blend: "dest-in" }]).webp({ quality: 80 }).toFile(`public/ui/av-${k}.webp`);
  }
  console.log("avatars", k);
}
// banners: 6 stacked bands separated by white lines
{
  const g = await grid("design/raw16/banners.png", 80, 1);
  let k = 0;
  for (const [y0, y1] of g.rows) {
    k++;
    const inset = 6;
    await sharp("design/raw16/banners.png").extract({ left: inset, top: y0 + inset, width: g.W - 2 * inset, height: y1 - y0 - 2 * inset }).resize(1200, 400, { fit: "cover" }).webp({ quality: 70 }).toFile(`public/ui/banner-${k}.webp`);
  }
  console.log("banners", k);
}
// the onboarding image (left half of the sign-in screen)
await sharp("design/raw16/hero.png").resize(960).webp({ quality: 66 }).toFile("public/ui/onboard.webp");
