// Member room art: validate a transparent PNG (docs/world-v2-plan.md 11.5), measure its plinth anchors the same
// way scripts/optimize-sprites.mjs does, store WebP copies and return the RoomArt that places it on the map.
import { randomUUID } from "crypto";
import sharp from "sharp";
import { putImage } from "./store";
import type { RoomArt } from "./types";

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 8 * 1024 * 1024;

export class ArtError extends Error {}

/** Plinth anchors of an isometric sprite (same algorithm as scripts/sprite-geom.mjs). */
function measure(data: Buffer, w: number, h: number) {
  const a = (x: number, y: number) => data[(y * w + x) * 4 + 3];
  const y0 = Math.floor(h * 0.4);
  let left = w, right = -1, top = h, bottom = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (a(x, y) <= 128) continue;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (y >= y0) {
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  const band = Math.max(2, Math.round(w * 0.004));
  const side = (x0: number, x1: number) => {
    const ys: number[] = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y < h; y++) if (a(x, y) > 128) ys.push(y);
    ys.sort((p, q) => p - q);
    return ys.length ? { mean: ys.reduce((s, v) => s + v, 0) / ys.length, min: ys[0], max: ys[ys.length - 1] } : null;
  };
  const L = side(left, Math.min(w - 1, left + band));
  const R = side(Math.max(0, right - band), right);
  return { left, right, top, bottom, L, R, cornerBottom: L && R ? (L.max + R.max) / 2 : (top + bottom) / 2 };
}

/** Checks the PNG, then stores it. Throws ArtError with a message a member can act on. */
export async function processRoomPng(buf: Buffer): Promise<{ art: RoomArt; warnings: string[] }> {
  if (buf.length > MAX_BYTES) throw new ArtError("The PNG is over 8 MB. Export it smaller.");
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIG)) throw new ArtError("That file is not a PNG. Export your room as a transparent PNG.");
  let img;
  try {
    img = await sharp(buf, { limitInputPixels: 4096 * 4096 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  } catch {
    throw new ArtError("The PNG could not be read. Re-export it and try again.");
  }
  const meta = await sharp(buf).metadata();
  const { width: w, height: h } = img.info;
  if (w < 512 || h < 512 || w > 4096 || h > 4096) throw new ArtError(`The PNG is ${w}×${h}; each side must be between 512 and 4096 px.`);
  if (!meta.hasAlpha) throw new ArtError("The PNG has no transparency. Remove the background so only your building remains.");
  const d = img.data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 16) clear++;
  if (clear < 0.25 * w * h) throw new ArtError("Less than a quarter of the image is transparent: it looks like the background is still there.");
  for (const [cx, cy] of [[0, 0], [w - 16, 0], [0, h - 16], [w - 16, h - 16]])
    for (let y = cy; y < cy + 16; y++)
      for (let x = cx; x < cx + 16; x++)
        if (d[(y * w + x) * 4 + 3] > 8) throw new ArtError("The corners must be fully transparent: remove the background.");
  for (let x = 0; x < w; x++)
    if (d[x * 4 + 3] > 8 || d[((h - 1) * w + x) * 4 + 3] > 8) throw new ArtError("Keep the edges clear: your building touches the top or bottom edge.");
  for (let y = 0; y < h; y++)
    if (d[y * w * 4 + 3] > 8 || d[(y * w + w - 1) * 4 + 3] > 8) throw new ArtError("Keep the edges clear: your building touches the left or right edge.");

  const m = measure(d, w, h);
  if (m.right <= m.left) throw new ArtError("No building found in the PNG.");
  const warnings: string[] = [];
  if (m.L && m.R && Math.abs(m.L.mean - m.R.mean) > 0.06 * h) warnings.push("The left and right corners of the plinth are at different heights: is the footprint level and isometric?");
  const ratio = w / h;
  if (ratio < 0.7 || ratio > 1.4) warnings.push(`The image is ${ratio.toFixed(2)}:1; rooms usually fit a roughly square image.`);

  const id = randomUUID();
  for (const size of [480, 960]) {
    const webp = await sharp(buf).resize(Math.min(size, w)).webp({ quality: 80, alphaQuality: 85, effort: 5 }).toBuffer();
    await putImage(`${id}-${size}`, "image/webp", webp);
  }
  const span = m.right - m.left;
  const art: RoomArt = {
    url: `/api/img/${id}-960`, w, h, left: m.left, right: m.right,
    cornerY: Math.round(m.cornerBottom - 0.024 * span), topY: m.top, sy: 0.917, fill: 0.96,
  };
  return { art, warnings };
}

/** Accepts the art as raw PNG bytes, base64 (optionally a data URL) or an https URL. */
export async function pngFrom(input: { png_base64?: string; base64?: string; url?: string }): Promise<Buffer> {
  const b64 = input.png_base64 ?? input.base64;
  if (b64) return Buffer.from(b64.replace(/^data:image\/png;base64,/, ""), "base64");
  if (input.url) {
    if (!/^https:\/\//.test(input.url)) throw new ArtError("The art URL must start with https://");
    const res = await fetch(input.url, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new ArtError(`Could not download the art (${res.status}).`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) throw new ArtError("The PNG is over 8 MB. Export it smaller.");
    return Buffer.from(await res.arrayBuffer());
  }
  throw new ArtError("Send the art as png_base64 or url.");
}
