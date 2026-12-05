// A26 (v11): two fixes on the parkland plate.
// 1. The bay: the outer city (A22d) brings its harbour into the plate's top-right corner, but the plate there is lawn,
//    so the plate's feathered rim showed a green block over the water. Blend the outer painting's own version of that
//    corner (water, beach, promenade) into the plate, so both layers agree.
// 2. The two lots without a mirrored partner become park (Skycastle repaints edge-out-padR/padL), so the campuses and
//    open plots read as one symmetric plan.
// Usage: node scripts/plate-fix.mjs [design/raw3/plate-v10.png] [design/raw3/outer-out-6.png] [design/raw3/plate-v11.png]
import sharp from "sharp";

const src = process.argv[2] ?? "design/raw3/plate-v10.png";
const outerSrc = process.argv[3] ?? "design/raw3/outer-out-6.png";
const dst = process.argv[4] ?? "design/raw3/plate-v11.png";
sharp.cache(false);

const base = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = base.info;
const plate = base.data;

// ---------- 1. the bay ----------
// where the outer painting put the plate (scripts/outer-crop.mjs: 1706 x 952 at 523, 292 of 2752 x 1536)
const mid = await sharp(outerSrc).removeAlpha().extract({ left: 523, top: 292, width: 1706, height: 952 })
  .resize(W, H, { kernel: "lanczos3" }).raw().toBuffer();
// water or beach in the top-right corner of the outer's version
const X0 = Math.round(W * 0.55), Y1 = Math.round(H * 0.32);
const hit = Buffer.alloc(W * H);
for (let y = 0; y < Y1; y++) for (let x = X0; x < W; x++) {
  const o = (y * W + x) * 3, r = mid[o], g = mid[o + 1], b = mid[o + 2];
  const water = b > g + 6 && b > r + 20;
  const sand = r > 190 && g > 175 && b > 140 && r - b < 70 && g > b;
  if (water || sand) hit[y * W + x] = 255;
}
// grow it over the shore and soften it, so the lawn behind the beach comes from the same painting
const grown = await sharp(hit, { raw: { width: W, height: H, channels: 1 } }).blur(40).extractChannel(0).raw().toBuffer();
for (let i = 0; i < grown.length; i++) grown[i] = grown[i] > 12 ? 255 : 0;
const bayMask = await sharp(grown, { raw: { width: W, height: H, channels: 1 } }).blur(30).extractChannel(0).raw().toBuffer();
let n = 0;
for (let i = 0; i < W * H; i++) {
  const a = bayMask[i] / 255;
  if (a <= 0) continue;
  n++;
  for (let c = 0; c < 3; c++) plate[i * 3 + c] = Math.round(plate[i * 3 + c] * (1 - a) + mid[i * 3 + c] * a);
}
console.log(`bay: blended ${(n / 1e3).toFixed(0)}k px`);

// ---------- 2. the unpaired lots become park ----------
for (const [id, left, top, cx, cy] of [["padR", 2112, 588, 2511, 768], ["padL", 334, 72, 654, 252]]) {
  const w = 640, h = 360;
  const gen = await sharp(`design/raw3/edge-out-${id}.png`).removeAlpha().resize(w, h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
  // a soft diamond over the pad and its rim
  const hw = 240, hh = 130;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#000"/>` +
    `<filter id="b"><feGaussianBlur stdDeviation="22"/></filter><polygon filter="url(#b)" fill="#fff" points="` +
    [[cx - left, cy - top - hh], [cx - left + hw, cy - top], [cx - left, cy - top + hh], [cx - left - hw, cy - top]].map((p) => p.join(",")).join(" ") +
    `"/></svg>`;
  const m = await sharp(Buffer.from(svg)).greyscale().raw().toBuffer();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = m[y * w + x] / 255;
    if (a <= 0) continue;
    const o = ((top + y) * W + left + x) * 3, g = (y * w + x) * 3;
    for (let c = 0; c < 3; c++) plate[o + c] = Math.round(plate[o + c] * (1 - a) + gen[g + c] * a);
  }
  console.log(`${id}: pasted`);
}

await sharp(plate, { raw: base.info }).png().toFile(dst);
console.log(`wrote ${dst}`);
