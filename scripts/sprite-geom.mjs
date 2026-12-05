// Shared sprite measurements for cutout.mjs and optimize-sprites.mjs (docs/world-v2-plan.md 6.4).
// Works on an RGBA buffer; all numbers are in that image's pixels.

/**
 * Finds the plinth anchors of an isometric sprite.
 * - left / right: extreme opaque x (alpha > 128) in the lower 60% of the image
 * - cornerY: mean y of the opaque pixels in the outer columns at those extremes
 * - plinth: height of the vertical edge at the side corners (the plinth face)
 * - cornerTop: y of the top-surface side corners (top of the plinth face)
 * - ratio: footprint width / top-surface diamond height (2 for a true 2:1 camera); sy = ratio / 2.
 *   Only meaningful for an empty plot, whose topmost pixel is the back corner.
 */
export function measure(data, w, h) {
  const a = (x, y) => data[(y * w + x) * 4 + 3];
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
  const side = (x0, x1) => {
    const ys = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y < h; y++) if (a(x, y) > 128) ys.push(y);
    ys.sort((p, q) => p - q);
    return ys.length ? { mean: ys.reduce((s, v) => s + v, 0) / ys.length, min: ys[0], max: ys[ys.length - 1] } : null;
  };
  const L = side(left, Math.min(w - 1, left + band));
  const R = side(Math.max(0, right - band), right);
  const cornerY = L && R ? (L.mean + R.mean) / 2 : (top + bottom) / 2;
  const plinth = L && R ? (L.max - L.min + (R.max - R.min)) / 2 : 0;
  const cornerTop = L && R ? (L.min + R.min) / 2 : cornerY;
  const cornerBottom = L && R ? (L.max + R.max) / 2 : cornerY;
  // the side corners sit halfway down the top-surface diamond
  const ratio = cornerTop > top ? (right - left) / (2 * (cornerTop - top)) : 2;
  return {
    w, h, left, right, top, bottom,
    cornerY: Math.round(cornerY), cornerTop: Math.round(cornerTop), cornerBottom: Math.round(cornerBottom),
    plinth: Math.round(plinth), ratio: +ratio.toFixed(3),
  };
}
