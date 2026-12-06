// v15: cuts the Skycastle game-UI sheets (design/ui/raw, see design/ASSETS.md v15) into small transparent WebPs in
// public/ui/. Every piece has a thick navy outline on a flat white background, so the background is removed by a
// flood fill from the edges and the anti-aliased rim is rebuilt as navy with partial alpha (no white halo).
// Usage: node scripts/cut-ui.mjs
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";

const RAW = "design/ui/raw";
const OUT = "public/ui";
mkdirSync(OUT, { recursive: true });
const NAVY = [27, 37, 64];

async function load(name) {
  const { data, info } = await sharp(`${RAW}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** Transparent background: flood fill near-white pixels connected to the region's border. */
function cutout(src, x0, y0, w, h) {
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) src.data.copy(px, y * w * 4, ((y0 + y) * src.w + x0) * 4, ((y0 + y) * src.w + x0 + w) * 4);
  const white = (i) => px[i] > 228 && px[i + 1] > 228 && px[i + 2] > 228;
  const bg = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop();
    if (bg[p] || !white(p * 4)) continue;
    bg[p] = 1;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (bg[p]) { px[i + 3] = 0; continue; }
    // the rim next to the background: a blend of navy outline and white, rebuilt as navy with partial alpha
    const x = p % w, y = (p / w) | 0;
    const edge = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w]);
    if (edge) {
      const lum = (px[i] + px[i + 1] + px[i + 2]) / 3;
      const a = Math.max(0, Math.min(1, (255 - lum) / (255 - 60)));
      px[i] = NAVY[0]; px[i + 1] = NAVY[1]; px[i + 2] = NAVY[2]; px[i + 3] = Math.round(a * 255);
    }
  }
  return sharp(px, { raw: { width: w, height: h, channels: 4 } });
}

/** Crops to the opaque bounding box, pads to a square and writes `size` px WebP. */
async function save(img, name, size, { square = true, q = 86 } = {}) {
  const trimmed = await img.png().toBuffer().then((b) => sharp(b).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true }));
  let s = sharp(trimmed.data);
  if (square) {
    const { width, height } = trimmed.info;
    const side = Math.max(width, height);
    s = s.extend({ top: Math.floor((side - height) / 2), bottom: Math.ceil((side - height) / 2), left: Math.floor((side - width) / 2), right: Math.ceil((side - width) / 2), background: { r: 0, g: 0, b: 0, alpha: 0 } });
    s = sharp(await s.png().toBuffer()).resize(size, size);
  } else s = s.resize({ width: size });
  const buf = await s.webp({ quality: q, alphaQuality: 90, effort: 6 }).toBuffer();
  writeFileSync(`${OUT}/${name}.webp`, buf);
  return buf.length;
}

let total = 0;
const GRIDS = {
  "icons-a": ["chat", "clan", "friends", "globe", "video", "mic", "mic-off", "video-off", "screen", "hangup", "send", "close", "back", "plus", "search", "crown"],
  "icons-b": ["trophy", "bell", "mail", "gear", "calendar", "leave", "check", "members", "star", "bolt", "chats", "pin", "info", "hammer", "lock", "megaphone"],
  avatars: ["rocket", "bolt", "crown", "leaf", "flame", "star", "gem", "planet", "anchor", "compass", "mountain", "gear", "coffee", "brush", "note", "controller"],
};
for (const [sheet, names] of Object.entries(GRIDS)) {
  const src = await load(sheet);
  const cell = src.w / 4;
  for (const [i, n] of names.entries()) {
    const x = (i % 4) * cell, y = Math.floor(i / 4) * cell;
    const file = sheet === "avatars" ? `avatar-${n}` : `i-${n}`;
    total += await save(cutout(src, Math.round(x), Math.round(y), Math.round(cell), Math.round(cell)), file, sheet === "avatars" ? 128 : 108); // icons show at 54px at most, so 2x
  }
}

// the kit: panels, ribbon, tabs and buttons, found as separate shapes on the white sheet
const kit = await load("frames");
function components(src) {
  const S = 8, w = Math.floor(src.w / S), h = Math.floor(src.h / S);
  const on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = ((y * S) * src.w + x * S) * 4;
      on[y * w + x] = src.data[i] < 235 || src.data[i + 1] < 235 || src.data[i + 2] < 235 ? 1 : 0;
    }
  const seen = new Uint8Array(w * h), out = [];
  for (let p = 0; p < w * h; p++) {
    if (!on[p] || seen[p]) continue;
    let l = w, r = 0, t = h, b = 0, n = 0;
    const st = [p];
    seen[p] = 1;
    while (st.length) {
      const q = st.pop(), x = q % w, y = (q / w) | 0;
      n++; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
      for (const d of [q - 1, q + 1, q - w, q + w]) if (d >= 0 && d < w * h && on[d] && !seen[d] && Math.abs((d % w) - x) <= 1) { seen[d] = 1; st.push(d); }
    }
    if (n > 200) out.push({ x: l * S - 8, y: t * S - 8, w: (r - l + 1) * S + 16, h: (b - t + 1) * S + 16 });
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}
const parts = components(kit);
console.log("kit parts:", parts.map((p) => `${p.x},${p.y} ${p.w}x${p.h}`).join(" | "));
const KIT = ["panel-light", "panel-dark", "ribbon", "tabs", "btn-green", "btn-blue", "btn-red", "btn-yellow"];
const WIDTH = { "panel-light": 560, "panel-dark": 560, ribbon: 480, tabs: 480 };
for (const [i, n] of KIT.entries()) {
  const p = parts[i];
  if (!p) break;
  const box = { x: Math.max(0, p.x), y: Math.max(0, p.y) };
  total += await save(cutout(kit, box.x, box.y, Math.min(p.w, kit.w - box.x), Math.min(p.h, kit.h - box.y)), n, WIDTH[n] ?? 320, { square: false, q: 88 });
}
console.log(`public/ui: ${(total / 1024).toFixed(0)} KB in all`);
