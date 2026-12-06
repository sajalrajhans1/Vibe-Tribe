// Districts 3–5 (v15, 6 Dec 2026): each district's plate is 2400 world units wider than the last at the same
// 0.573 px per unit and the same shape, centred on Tribe Center; the previous plate sits unchanged in its middle.
// District n's lots are a ring around district n-1's park, picked by scripts/dn-lots.mjs into src/lib/lots-meta.json.
import { readFileSync } from "node:fs";
import { S } from "./world-geom.mjs";

export const plateOf = (n) => {
  const w = 4800 + 2400 * (n - 1); // d1 4800 (plate 1), d2 7200, d3 9600, d4 12000, d5 14400
  return { n, w, h: (w * 1536) / 2752, cx: 0, cy: 180, px: { w: Math.round(w * S), h: Math.round((w * 1536 * S) / 2752) } };
};
export const toPxOf = (P) => ([x, y]) => [(x - (P.cx - P.w / 2)) * S, (y - (P.cy - P.h / 2)) * S];
export const cell = ([gx, gy]) => [(gx - gy) * 180, (gx + gy + 1) * 90];

/** The plate image each district is painted on top of. */
export const plateFile = (n) => (n === 1 ? "design/raw3/plate-v11.png" : n === 2 ? "design/raw3/plate-d2-final.png" : `design/raw3/plate-d${n}.png`);

/** The park inside a district's plate, as an ellipse in world units (fractions of the plate, read off plate-d2). */
export const parkOf = (P) => ({ cx: P.cx, cy: P.cy, a: P.w * 0.455, b: P.h * 0.43 });
export const inEllipse = (e, [x, y], grow = 0) => ((x - e.cx) / (e.a + grow)) ** 2 + ((y - e.cy) / (e.b + grow / 2)) ** 2 <= 1;

/** The bay (top right of plate d2), as painted at true scale and as every later plate's upscaled background shows it. */
const BAY = { cx: 2385, cy: -1829, a: 1665, b: 900 };
export const baysUpTo = (n) => {
  const out = [];
  for (let k = 2; k <= n; k++) {
    const f = plateOf(k).w / plateOf(2).w; // the background of plate k is plate k-1 scaled by w_k / w_(k-1), compounding
    out.push({ cx: BAY.cx * f, cy: P0cy + (BAY.cy - P0cy) * f, a: BAY.a * f, b: BAY.b * f });
  }
  return out;
};
const P0cy = 180;

export const lotsMeta = () => JSON.parse(readFileSync("src/lib/lots-meta.json", "utf8"));
/** Every lot of districts 1..n. */
export const lotsUpTo = (n, meta = lotsMeta()) => [
  ...Object.values(meta.brands), ...meta.open, ...(n >= 2 ? meta.d2 : []), ...(n >= 3 ? meta.d3 ?? [] : []), ...(n >= 4 ? meta.d4 ?? [] : []),
  ...(n >= 5 ? meta.d5 ?? [] : []),
];
