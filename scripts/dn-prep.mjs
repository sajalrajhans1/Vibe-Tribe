// Districts 3–5 (v15): builds district n's starting canvas and the crops the image model repaints.
//   canvas: plate n-1 upscaled to plate n's size (so the city and the bay carry on outward), plate n-1 pasted at
//   true scale in the middle, then the ring between the old park and the new park laid as flat lawn (the model turns
//   it into park) with every new lot marked as a mown diamond in a hedge oval (as scripts/d2-guide.mjs did).
//   crops: a grid of overlapping 1504 x 846 crops at 2x; only crops that hold new paint are written.
// Then Skycastle repaints design/raw3/edge-in-d<n>-<i>.jpg into edge-out-d<n>-<i>.png and scripts/dn-paste.mjs
// puts them back.
// Usage: node scripts/dn-prep.mjs <3|4|5>
import sharp from "sharp";
import { writeFileSync } from "node:fs";
import { S } from "./world-geom.mjs";
import { baysUpTo, cell, lotsMeta, parkOf, plateFile, plateOf, toPxOf } from "./dn-geom.mjs";
sharp.cache(false);

const n = Number(process.argv[2]);
if (!(n >= 3 && n <= 5)) throw new Error("usage: node scripts/dn-prep.mjs <3|4|5>");
const P = plateOf(n), Q = plateOf(n - 1), px = toPxOf(P);
const W = P.px.w, H = P.px.h;
const lots = lotsMeta()[`d${n}`];
if (!lots?.length) throw new Error(`no d${n} lots: run node scripts/dn-lots.mjs ${n}`);

const bg = await sharp(plateFile(n - 1)).removeAlpha().resize(W, H, { kernel: "lanczos3" }).png().toBuffer();
const prev = await sharp(plateFile(n - 1)).removeAlpha().png().toBuffer();
const at = [Math.round((W - Q.px.w) / 2), Math.round((H - Q.px.h) / 2)];

// the new lawn ring: inside the new park, outside the old park (grown a little), never over the bay
const ell = (e, grow, fill, extra = "") => {
  const [cx, cy] = px([e.cx, e.cy]);
  return `<ellipse cx="${cx}" cy="${cy}" rx="${(e.a + grow) * S}" ry="${(e.b + grow / 2) * S}" fill="${fill}" ${extra}/>`;
};
const blur = 60;
// v2: the lawn is opaque (no ghost of the upscaled plate shows through, or the model paints it back as buildings and
// fake plots), with a faint mottle so it reads as grass
const lawn = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><filter id="b"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
  `<filter id="t"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 0.56  0 0 0 0 0.66  0 0 0 0 0.34  0 0 0 0.35 0"/></filter>` +
  `<mask id="m"><rect width="100%" height="100%" fill="#000"/><g filter="url(#b)">${ell(parkOf(P), -120, "#fff")}${ell(parkOf(Q), 160, "#000")}` +
  baysUpTo(n).map((b) => ell(b, 0, "#000")).join("") + `</g></mask>` +
  `<g mask="url(#m)"><rect width="100%" height="100%" fill="#9aad5f"/><rect width="100%" height="100%" filter="url(#t)"/></g></svg>`;

// one bay: the true-scale bay and its upscaled copy merge into a single body of real painted water (a mirrored tile
// of plate 2's open bay), outside the old park, so the model sees one shoreline instead of two stacked ones
const waterMask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/>` +
  `<filter id="s"><feGaussianBlur stdDeviation="5"/></filter><filter id="b"><feGaussianBlur stdDeviation="${blur}"/></filter><g filter="url(#s)">` +
  baysUpTo(n).map((b) => ell(b, 0, "#fff")).join("") + `</g><g filter="url(#b)">${ell(parkOf(Q), -120, "#000")}</g></svg>`)).greyscale().extractChannel(0).raw().toBuffer();
const patch = await sharp("design/raw3/plate-d2-final.png").removeAlpha().extract({ left: 3300, top: 40, width: 400, height: 260 }).png().toBuffer();
const quad = await sharp({ create: { width: 800, height: 520, channels: 3, background: "#000" } }).composite([
  { input: patch, left: 0, top: 0 }, { input: await sharp(patch).flop().toBuffer(), left: 400, top: 0 },
  { input: await sharp(patch).flip().toBuffer(), left: 0, top: 260 }, { input: await sharp(patch).flip().flop().toBuffer(), left: 400, top: 260 },
]).png().toBuffer();
const water = await sharp(await sharp(quad).removeAlpha().extend({ right: W - 800, bottom: H - 520, extendWith: "repeat" }).raw().toBuffer(), { raw: { width: W, height: H, channels: 3 } })
  .joinChannel(waterMask, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();

// v2: plate n-1 goes in with feathered edges, so its rim blends into the upscaled city instead of a hard seam
const F = 90;
const prevAlpha = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Q.px.w}" height="${Q.px.h}"><rect width="100%" height="100%" fill="#000"/>` +
  `<filter id="f"><feGaussianBlur stdDeviation="${F / 2.5}"/></filter><rect x="${F}" y="${F}" width="${Q.px.w - 2 * F}" height="${Q.px.h - 2 * F}" fill="#fff" filter="url(#f)"/></svg>`))
  .greyscale().extractChannel(0).raw().toBuffer();
const prevSoft = await sharp(prev).removeAlpha().joinChannel(prevAlpha, { raw: { width: Q.px.w, height: Q.px.h, channels: 1 } }).png().toBuffer();

// lot marks, as in d2-guide
const pts = (p) => p.map((q) => px(q).map((v) => v.toFixed(1)).join(",")).join(" ");
const marks = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` + lots.map((l) => {
  const [x, y] = cell(l), hw = 300, hh = 150, [cx, cy] = px([x, y]);
  return `<ellipse cx="${cx}" cy="${cy}" rx="${(370 * S).toFixed(1)}" ry="${(185 * S).toFixed(1)}" fill="#7fae55" stroke="#2f5a26" stroke-width="${(34 * S).toFixed(1)}"/>` +
    `<polygon points="${pts([[x, y - hh], [x + hw, y], [x, y + hh], [x - hw, y]])}" fill="#a9d06f" stroke="#e9e2cf" stroke-width="${(10 * S).toFixed(1)}"/>`;
}).join("") + `</svg>`;

const base = await sharp(bg).composite([{ input: prevSoft, left: at[0], top: at[1] }]).png().toBuffer();
// the paste canvas: what stays wherever no repainted crop lands (lawn and water included)
const pre = await sharp(base).composite([{ input: Buffer.from(lawn) }, { input: water }]).png().toBuffer();
await sharp(pre).toFile(`design/raw3/d${n}-base.png`);
const guide = await sharp(pre).composite([{ input: Buffer.from(marks) }]).png().toBuffer();
await sharp(guide).toFile(`design/raw3/d${n}-guide.png`);
await sharp(guide).resize(1600).jpeg({ quality: 80 }).toFile(`design/raw3/d${n}-guide-small.jpg`);

// which crops need new paint: anything outside the old park, or near a new lot
const needSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>${ell(parkOf(Q), -60, "#000")}` +
  lots.map((l) => { const [cx, cy] = px(cell(l)); return `<ellipse cx="${cx}" cy="${cy}" rx="${560 * S}" ry="${290 * S}" fill="#fff"/>`; }).join("") + `</svg>`;
const need = await sharp(Buffer.from(needSvg)).greyscale().extractChannel(0).raw().toBuffer();
const CW = 1504, CH = 846;
const steps = (len, c) => { const k = Math.ceil((len - c) / (c * 0.88)); return Array.from({ length: k + 1 }, (_, i) => Math.round((i * (len - c)) / k)); };
const crops = [];
let i = 0;
for (const top of steps(H, CH)) for (const left of steps(W, CW)) {
  let on = 0;
  for (let y = top; y < top + CH; y += 8) for (let x = left; x < left + CW; x += 8) if (need[y * W + x] > 127) on++;
  if (on / ((CW / 8) * (CH / 8)) < 0.04) continue;
  const id = `d${n}-${i++}`;
  // the marked lots this crop shows whole or in part, so the prompt can say how many to paint
  const shown = lots.filter((l) => { const [cx, cy] = px(cell(l)); return cx > left - 370 * S && cx < left + CW + 370 * S && cy > top - 185 * S && cy < top + CH + 185 * S; }).length;
  const bay = (() => { let w = 0, k = 0; for (let y = top; y < top + CH; y += 16) for (let x = left; x < left + CW; x += 16) { k++; if (waterMask[y * W + x] > 127) w++; } return +(w / k).toFixed(2); })();
  crops.push({ id, left, top, w: CW, h: CH, lots: shown, bay });
  await sharp(guide).extract({ left, top, width: CW, height: CH }).resize(CW * 2, CH * 2, { kernel: "lanczos3" }).jpeg({ quality: 90 }).toFile(`design/raw3/edge-in-${id}.jpg`);
}
writeFileSync(`design/raw3/d${n}-crops.json`, JSON.stringify({ src: `design/raw3/d${n}-base.png`, guide: `design/raw3/d${n}-guide.png`, crops }, null, 2));
console.log(`district ${n}: canvas ${W}x${H}, plate ${n - 1} at ${at}, ${lots.length} lots, ${crops.length} crops`);
