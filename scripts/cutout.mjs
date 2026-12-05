// Cuts a sprite out of its flat key-colour background into a trimmed, transparent PNG (docs/world-v2-plan.md 6.4).
// Usage: node scripts/cutout.mjs <in.png> <out.png> [--key magenta|green|white] [--despill-all] [--glass]
// --glass keeps enclosed pockets of key colour (the background seen through windows and glass drums) and
// repaints them as a pale sky reflection instead of punching holes in the building.
// --despill-all also removes the pink cast that magenta bounce light leaves on shaded stone. Use it for plots,
// podiums and the plaza only: it would also dull a pink or purple brand colour.
//
// The key is hue based, so darker shades of the key colour (baked shadows on the background) go too.
// Edge pixels are un-mixed against the measured background colour and despilled.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { measure } from "./sprite-geom.mjs";

const ALL = process.argv.includes("--despill-all");
const GLASS = process.argv.includes("--glass");
// --loose <f>: how key-like a pixel must be (as a share of the background's strength) for the flood fill to
// cross it. Raise it (0.6) when glossy surfaces reflect the key colour and get eaten.
const li = process.argv.indexOf("--loose");
const LOOSE_F = li >= 0 ? Number(process.argv[li + 1]) : 0.4;
// --pocket <px>: the smallest enclosed pocket of key colour that is punched out (default 150). Lower it (3) for
// lattices such as cranes and scaffolding, where every small gap shows the background.
const pi = process.argv.indexOf("--pocket");
const POCKET = pi >= 0 ? Number(process.argv[pi + 1]) : 150;
const VALUED = new Set(["--loose", "--pocket"]);
const argv = process.argv.slice(2).filter((a, i, all) => a !== "--despill-all" && a !== "--glass" && !VALUED.has(a) && !VALUED.has(all[i - 1]));
const ki = argv.indexOf("--key");
const KEY = ki >= 0 ? argv[ki + 1] : "magenta";
const [input, output] = argv.filter((_, i) => ki < 0 || (i !== ki && i !== ki + 1));
if (!input || !output) {
  console.error("usage: node scripts/cutout.mjs <in.png> <out.png> [--key magenta|green|white]");
  process.exit(1);
}

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const N = w * h;

/** How strongly a pixel reads as the key colour: about 0 for the subject, 0.5-1 for the background. */
function score(r, g, b) {
  const mx = Math.max(r, g, b, 1);
  if (KEY === "magenta") return Math.abs(r - b) > 0.5 * mx ? 0 : (Math.min(r, b) - g) / mx;
  if (KEY === "green") return (g - Math.max(r, b)) / mx;
  const chroma = mx - Math.min(r, g, b); // white
  return chroma > 22 ? 0 : (Math.min(r, g, b) - 205) / 50;
}

const S = new Float32Array(N);
for (let i = 0; i < N; i++) S[i] = score(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);

// background colour and strength, from the border
const border = [];
for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
const med = (arr) => arr.sort((p, q) => p - q)[arr.length >> 1];
const B = [0, 1, 2].map((c) => med(border.map((i) => data[i * 4 + c])));
const sBg = Math.max(0.3, med(border.map((i) => S[i])));

// 1) flood fill from the border through anything key-like
const LOOSE = sBg * LOOSE_F, STRONG = sBg * Math.max(0.7, LOOSE_F + 0.15);
const bg = new Uint8Array(N);
const stack = border.filter((i) => S[i] > LOOSE);
while (stack.length) {
  const i = stack.pop();
  if (bg[i] || S[i] <= LOOSE) continue;
  bg[i] = 1;
  const x = i % w, y = (i / w) | 0;
  if (x > 0) stack.push(i - 1);
  if (x < w - 1) stack.push(i + 1);
  if (y > 0) stack.push(i - w);
  if (y < h - 1) stack.push(i + w);
}
// 2) enclosed pockets of strong key colour (gaps under arches, between trees) of POCKET px or more
const seen = new Uint8Array(N);
const pocket = new Uint8Array(N);
for (let s = 0; s < N; s++) {
  if (bg[s] || seen[s] || S[s] <= STRONG) continue;
  const comp = [];
  const st = [s];
  seen[s] = 1;
  while (st.length) {
    const i = st.pop();
    comp.push(i);
    const x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
      if (j >= 0 && !seen[j] && !bg[j] && S[j] > LOOSE) {
        seen[j] = 1;
        st.push(j);
      }
  }
  if (comp.length >= POCKET) for (const i of comp) (GLASS ? (pocket[i] = 1) : (bg[i] = 1));
}
// distance (up to 2 px) from a glass pocket
const pdist = new Uint8Array(N).fill(255);
if (GLASS) {
  let f = [];
  for (let i = 0; i < N; i++) if (pocket[i]) { pdist[i] = 0; f.push(i); }
  for (let d = 1; d <= 2; d++) {
    const next = [];
    for (const i of f) {
      const x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
        if (j >= 0 && !bg[j] && pdist[j] > d) { pdist[j] = d; next.push(j); }
    }
    f = next;
  }
}

// 3) distance (in px, up to 3) from the background, for the edge band
const dist = new Uint8Array(N).fill(255);
let front = [];
for (let i = 0; i < N; i++) if (bg[i]) { dist[i] = 0; front.push(i); }
for (let d = 1; d <= 3; d++) {
  const next = [];
  for (const i of front) {
    const x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
      if (j >= 0 && dist[j] > d) { dist[j] = d; next.push(j); }
  }
  front = next;
}

const out = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  if (bg[i]) continue;
  let r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = 1;
  if (pdist[i] <= 2 && dist[i] > 2) {
    // seen through glass: swap the key colour for a pale sky reflection, lighter towards the top
    const f = Math.min(1, Math.max(0, S[i] / sBg));
    const t = ((i / w) | 0) / h;
    const G = [206 - 40 * t, 220 - 36 * t, 228 - 30 * t];
    const L = 0.55 + 0.45 * Math.min(1, Math.max(r, b) / Math.max(B[0], B[2]));
    const k = Math.max(0, Math.min(r, b) - g); // the subject's own detail, with the key tint pulled out
    r = (r - k) * (1 - f) + G[0] * L * f; g = g * (1 - f) + G[1] * L * f; b = (b - k) * (1 - f) + G[2] * L * f;
    out[i * 4] = Math.max(0, Math.min(255, Math.round(r)));
    out[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(g)));
    out[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(b)));
    out[i * 4 + 3] = 255;
    continue;
  }
  if (dist[i] <= 2) {
    // un-mix against the background: c = a·F + (1 − a)·B
    a = Math.min(1, Math.max(0, 1 - S[i] / sBg));
    if (a < 0.08) continue;
    r = (r - (1 - a) * B[0]) / a; g = (g - (1 - a) * B[1]) / a; b = (b - (1 - a) * B[2]) / a;
  }
  // strongly saturated colours (a red logo, an orange track) are brand colour, not a magenta cast
  if (ALL && KEY === "magenta" && r > g + 4 && r - Math.min(g, b) < 90) {
    // warm pixel with a magenta cast: assume the stone's blue sits a little under its green
    const k = Math.max(0, b - g + 8);
    r -= k; b -= k;
    // pink-tinted neutrals (stone, render) go back to warm grey; greens, warm window light and beige paving keep their colour
    if (b >= g - 15 && r > (g + b) / 2 + 10) r = (g + b) / 2 + 10;
  }
  if (dist[i] <= 3) {
    // despill: pull the key channels back toward the others
    if (KEY === "magenta" && Math.min(r, b) > g) { const k = Math.min(r, b) - g; r -= k; b -= k; }
    if (KEY === "green" && g > Math.max(r, b)) g = Math.max(r, b);
  }
  out[i * 4] = Math.max(0, Math.min(255, Math.round(r)));
  out[i * 4 + 1] = Math.max(0, Math.min(255, Math.round(g)));
  out[i * 4 + 2] = Math.max(0, Math.min(255, Math.round(b)));
  out[i * 4 + 3] = Math.round(a * 255);
}

// 4) drop specks: opaque islands under 64 px
const lab = new Uint8Array(N);
for (let s = 0; s < N; s++) {
  if (lab[s] || !out[s * 4 + 3]) continue;
  const comp = [s];
  lab[s] = 1;
  for (let k = 0; k < comp.length; k++) {
    const i = comp[k], x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1])
      if (j >= 0 && !lab[j] && out[j * 4 + 3]) { lab[j] = 1; comp.push(j); }
  }
  if (comp.length < 64) for (const i of comp) out[i * 4 + 3] = 0;
}

// 5) trim to the opaque box with a 2 px pad
let x0 = w, y0 = h, x1 = -1, y1 = -1;
for (let i = 0; i < N; i++) if (out[i * 4 + 3]) {
  const x = i % w, y = (i / w) | 0;
  if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
}
x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2);
const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
const cut = Buffer.alloc(cw * ch * 4);
for (let y = 0; y < ch; y++) out.copy(cut, y * cw * 4, ((y + y0) * w + x0) * 4, ((y + y0) * w + x1 + 1) * 4);

mkdirSync(dirname(output), { recursive: true });
await sharp(cut, { raw: { width: cw, height: ch, channels: 4 } }).png({ compressionLevel: 9 }).toFile(output);
console.log(JSON.stringify({ file: output, bg: B, sBg: +sBg.toFixed(2), ...measure(cut, cw, ch) }));
