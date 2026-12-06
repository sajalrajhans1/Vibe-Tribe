// District 2 (v14, 6 Dec 2026): the park grows outward past the first painted plate. The district-2 plate covers a
// wider world at the same 0.573 px per unit; the first plate sits unchanged in its middle.
import { PLATE as P1, S } from "./world-geom.mjs";
export const D2 = { w: 7200, h: (7200 * 1536) / 2752, cx: 0, cy: 180 };
export const D2PX = { w: Math.round(D2.w * S), h: Math.round(D2.h * S) }; // 4128 x 2304
export const d2Px = ([x, y]) => [(x - (D2.cx - D2.w / 2)) * S, (y - (D2.cy - D2.h / 2)) * S];
export const P1_AT = d2Px([P1.cx - P1.w / 2, P1.cy - P1.h / 2]).map(Math.round); // where plate 1 sits: 688, 384
export const cell = ([gx, gy]) => [(gx - gy) * 180, (gx + gy + 1) * 90];

// the district-2 lots, in mirrored pairs (x flips sign), filled in this order once district 1 is full
export const D2_LOTS = [
  [-7, 6], [6, -7], [-10, 0], [0, -10], [-2, 11], [11, -2], [-11, 4], [4, -11], [6, 11], [11, 6], [2, 13], [13, 2], [-10, -4],
];
