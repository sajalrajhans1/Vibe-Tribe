// v18: removes a plain background (white, or any one solid colour) from a picture, in the browser. Used by the Add
// Project wizard for logos and for buildings made in an image app. No service, no model: it flood-fills from the
// edges through every pixel close to the background colour, then softens the edge so the cut-out isn't jagged.

export type Cutout = { blob: Blob; dataUrl: string; removed: boolean; width: number; height: number };

const load = (file: Blob) =>
  new Promise<HTMLImageElement>((ok, bad) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => bad(new Error("That picture couldn't be opened. Try a PNG or JPG."));
    img.src = url;
  });

export async function cutout(file: Blob, opts: { max?: number; min?: number } = {}): Promise<Cutout> {
  const img = await load(file);
  let w = img.naturalWidth, h = img.naturalHeight;
  const max = opts.max ?? 4096, min = opts.min ?? 0;
  const k = Math.min(1, max / Math.max(w, h)) * Math.max(1, min / Math.min(w, h));
  w = Math.round(w * k);
  h = Math.round(h * k);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data;

  const at = (x: number, y: number) => (y * w + x) * 4;
  const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
  let removed = false;
  // already transparent around the edges: keep it as it is
  if (!corners.every((i) => d[i + 3] < 12)) {
    // the background colour: the median of the border pixels
    const border: number[][] = [];
    const step = Math.max(1, Math.floor((w + h) / 400));
    for (let x = 0; x < w; x += step) border.push([...d.slice(at(x, 0), at(x, 0) + 3)], [...d.slice(at(x, h - 1), at(x, h - 1) + 3)]);
    for (let y = 0; y < h; y += step) border.push([...d.slice(at(0, y), at(0, y) + 3)], [...d.slice(at(w - 1, y), at(w - 1, y) + 3)]);
    const med = [0, 1, 2].map((ch) => border.map((p) => p[ch]).sort((a, b) => a - b)[border.length >> 1]);
    const dist = (i: number) => Math.hypot(d[i] - med[0], d[i + 1] - med[1], d[i + 2] - med[2]);
    const close = border.filter((p) => Math.hypot(p[0] - med[0], p[1] - med[1], p[2] - med[2]) < 40).length / border.length;
    if (close > 0.6) {
      // flood fill from the edges through background-coloured pixels
      const TOL = 42, SOFT = 78;
      const seen = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0, tail = 0;
      const push = (x: number, y: number) => {
        const p = y * w + x;
        if (seen[p]) return;
        if (dist(p * 4) > TOL) return;
        seen[p] = 1;
        queue[tail++] = p;
      };
      for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
      for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
      while (head < tail) {
        const p = queue[head++], x = p % w, y = (p / w) | 0;
        d[p * 4 + 3] = 0;
        if (x > 0) push(x - 1, y);
        if (x < w - 1) push(x + 1, y);
        if (y > 0) push(x, y - 1);
        if (y < h - 1) push(x, y + 1);
      }
      // soften: pixels next to the cleared area that are still close to the background fade out a little
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (seen[p]) continue;
          if (!(seen[p - 1] || seen[p + 1] || seen[p - w] || seen[p + w])) continue;
          const dd = dist(p * 4);
          if (dd < SOFT) d[p * 4 + 3] = Math.min(d[p * 4 + 3], Math.round(255 * ((dd - TOL) / (SOFT - TOL)) ** 0.8));
        }
      removed = tail > 0;
      g.putImageData(im, 0, 0);
    }
  }
  const blob = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/png"));
  return { blob, dataUrl: c.toDataURL("image/png"), removed, width: w, height: h };
}
