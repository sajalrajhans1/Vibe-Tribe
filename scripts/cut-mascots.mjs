// v16.9: cut the 16 mascot profile pictures (design/raw16/avatars-mascot.png, a 4×4 sheet of circles on white)
// into public/ui/av-1..16.webp: 160px, circle-masked. Bands are found from the white gaps, so no hand-tuned boxes.
import sharp from "sharp";
const src = process.argv[2] ?? "design/raw16/avatars-mascot.png";
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const ink = (x, y) => { const i = (y * W + x) * 3; return data[i] < 236 || data[i + 1] < 236 || data[i + 2] < 236; };
function bands(n, len, at) {
  const on = Array.from({ length: len }, (_, k) => { let c = 0; for (let j = 0; j < n; j += 4) if (at(k, j)) c++; return c > 6; });
  const out = []; let s = -1;
  on.forEach((v, k) => { if (v && s < 0) s = k; if (!v && s >= 0) { if (k - s > 100) out.push([s, k]); s = -1; } });
  if (s >= 0) out.push([s, len]);
  return out;
}
const cols = bands(H, W, (x, y) => ink(x, y)), rows = bands(W, H, (y, x) => ink(x, y));
if (cols.length !== 4 || rows.length !== 4) throw new Error(`expected 4×4, got ${cols.length}×${rows.length}`);
const S = 160, mask = Buffer.from(`<svg width="${S}" height="${S}"><circle cx="${S / 2}" cy="${S / 2}" r="${S / 2}"/></svg>`);
let n = 0;
for (const [y0, y1] of rows) for (const [x0, x1] of cols) {
  n++;
  const d = Math.min(x1 - x0, y1 - y0), inset = Math.round(d * 0.012);
  const left = Math.round((x0 + x1 - d) / 2) + inset, top = Math.round((y0 + y1 - d) / 2) + inset, size = d - 2 * inset;
  const out = await sharp(src).extract({ left, top, width: size, height: size }).resize(S, S)
    .composite([{ input: mask, blend: "dest-in" }]).webp({ quality: 82, alphaQuality: 80 }).toFile(`public/ui/av-${n}.webp`);
  console.log(`av-${n}`, out.size);
}
