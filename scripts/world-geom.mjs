// Shared world geometry for the asset scripts. World units are iso screen pixels at zoom 1.
// Keep in step with src/lib/iso.ts, src/lib/camera.ts and docs/world-v2-plan.md section 5.

/** Nano Banana Pro 2K 16:9 output size: the world plate and the layout guide are drawn at this size. */
export const GEN = { w: 2752, h: 1536 };

/** The painted world plate in world units, centred on Tribe Center. */
// v5 (5 Dec 2026): the plate covers exactly what the camera may show, so every pixel is used
export const PLATE = { w: 4800, h: (4800 * GEN.h) / GEN.w, cx: 0, cy: 180 };

/** Guide/plate pixels per world unit. */
export const S = GEN.w / PLATE.w;

/** World point -> pixel in the 2752x1536 guide/plate. */
export const toPx = ([x, y]) => [(x - (PLATE.cx - PLATE.w / 2)) * S, (y - (PLATE.cy - PLATE.h / 2)) * S];

/** Iso grid corner (i, j) -> world point. Cell (gx, gy) spans corners gx..gx+1 and gy..gy+1. */
export const grid = (i, j) => [(i - j) * 180, (i + j) * 90];

/** Buildable member district: cells gx, gy in [lo, hi]. */
export const DISTRICT = { lo: -4, hi: 5 };

export function districtCorners() {
  const { lo, hi } = DISTRICT;
  return { top: grid(lo, lo), right: grid(hi + 1, lo), bottom: grid(hi + 1, hi + 1), left: grid(lo, hi + 1) };
}

/** Centre detail area (L2c): 4000 units wide, same shape as a 2K 16:9 render. */
export const CENTRE = {
  x0: -2000,
  x1: 2000,
  y0: PLATE.cy - (2000 * GEN.h) / GEN.w,
  y1: PLATE.cy + (2000 * GEN.h) / GEN.w,
};
