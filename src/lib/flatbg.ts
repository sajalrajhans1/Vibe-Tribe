// v18.4: removes a plain background (white or one flat colour) from a logo on the server, for logos an AI agent
// uploads (the wizard does the same in the browser, components/member/cutout.ts). Flood fill from the edges.
import sharp from "sharp";

export async function removeFlatBackground(input: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, d = data;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  if (corners.every((i) => d[i + 3] < 12)) return input; // already transparent
  const border: number[][] = [];
  const step = Math.max(1, Math.floor((w + h) / 400));
  for (let x = 0; x < w; x += step) border.push([d[at(x, 0)], d[at(x, 0) + 1], d[at(x, 0) + 2]], [d[at(x, h - 1)], d[at(x, h - 1) + 1], d[at(x, h - 1) + 2]]);
  for (let y = 0; y < h; y += step) border.push([d[at(0, y)], d[at(0, y) + 1], d[at(0, y) + 2]], [d[at(w - 1, y)], d[at(w - 1, y) + 1], d[at(w - 1, y) + 2]]);
  const med = [0, 1, 2].map((c) => border.map((p) => p[c]).sort((a, b) => a - b)[border.length >> 1]);
  const close = border.filter((p) => Math.hypot(p[0] - med[0], p[1] - med[1], p[2] - med[2]) < 40).length / border.length;
  if (close < 0.6) return input; // not a plain background: keep the picture as it is
  const dist = (i: number) => Math.hypot(d[i] - med[0], d[i + 1] - med[1], d[i + 2] - med[2]);
  const TOL = 42, SOFT = 78;
  const seen = new Uint8Array(w * h), q = new Int32Array(w * h);
  let hd = 0, tl = 0;
  const push = (x: number, y: number) => { const p = y * w + x; if (seen[p] || dist(p * 4) > TOL) return; seen[p] = 1; q[tl++] = p; };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (hd < tl) {
    const p = q[hd++], x = p % w, y = (p / w) | 0;
    d[p * 4 + 3] = 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (seen[p] || !(seen[p - 1] || seen[p + 1] || seen[p - w] || seen[p + w])) continue;
      const dd = dist(p * 4);
      if (dd < SOFT) d[p * 4 + 3] = Math.min(d[p * 4 + 3], Math.round(255 * ((dd - TOL) / (SOFT - TOL)) ** 0.8));
    }
  return sharp(d, { raw: info }).png().toBuffer();
}
