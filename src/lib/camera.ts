// Pure camera maths for the world map. No imports, so `node scripts/test-camera.mjs` can test it directly.
// World units are iso screen pixels at zoom 1. See docs/world-v2-plan.md 7.2.

export type Cam = { x: number; y: number; z: number };
export type View = { w: number; h: number };
/**
 * Where the camera may look. v8: `inner` (optional) is the sharp middle of the world; between zoom zIn[0] and zIn[1]
 * the bounds shrink from the whole world to it, so the soft outskirts are only ever seen from far away.
 */
export type Plate = { w: number; h: number; cx: number; cy: number; inner?: { w: number; h: number; cx: number; cy: number }; zIn?: [number, number] };
export type Limits = { zMin: number; zMax: number };

/** Safe margin inside the plate edge (world units). The camera rests inside plate − EDGE; rubber banding may use the margin. */
// v5: the plate is cut to what the camera may show, so the margin is small
export const EDGE = 60;
/** Inertia decay time constant (ms) and the speed (screen px per ms) below which it stops. */
export const INERTIA_TAU = 325;
export const INERTIA_STOP = 0.02;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function limits(v: View, p: Plate, phone: boolean): Limits {
  // v10: pulled back far enough to see the whole commons, not the whole world. v15: districts 3-5 are wider, so the
  // floor drops with the world's width and the whole city still fits
  const tierMin = (phone ? 0.16 : 0.24) * Math.min(1, 7000 / p.w);
  const zMin = Math.max(v.w / (p.w - 2 * EDGE), v.h / (p.h - 2 * EDGE), tierMin);
  // v8: never closer than the art stays sharp (the plate is 0.57 px per unit, the buildings about 0.9)
  return { zMin, zMax: Math.max(zMin, phone ? 0.7 : 0.8) };
}

/** How far the camera centre may sit from the plate centre at zoom z. */
export function slack(v: View, p: Plate, z: number) {
  const b = bounds(p, z);
  return { x: Math.max(0, b.w / 2 - EDGE - v.w / (2 * z)), y: Math.max(0, b.h / 2 - EDGE - v.h / (2 * z)), cx: b.cx, cy: b.cy };
}

/** The roaming bounds at zoom z: the whole world when far out, closing in on `inner` as the camera gets close. */
export function bounds(p: Plate, z: number) {
  if (!p.inner || !p.zIn) return p;
  const t0 = clamp((z - p.zIn[0]) / (p.zIn[1] - p.zIn[0]), 0, 1), t = t0 * t0 * (3 - 2 * t0);
  const mix = (a: number, b: number) => a + (b - a) * t;
  return { w: mix(p.w, p.inner.w), h: mix(p.h, p.inner.h), cx: mix(p.cx, p.inner.cx), cy: mix(p.cy, p.inner.cy) };
}

/** Hard clamp: zoom inside the limits and the whole view inside plate − EDGE. */
export function clampCam(c: Cam, v: View, p: Plate, l: Limits): Cam {
  const z = clamp(c.z, l.zMin, l.zMax);
  const s = slack(v, p, z);
  return { z, x: clamp(c.x, s.cx - s.x, s.cx + s.x), y: clamp(c.y, s.cy - s.y, s.cy + s.y) };
}

/** Largest overshoot past the hard bounds (world units) a drag may show: 40 screen px, never more than EDGE. */
export const maxOvershoot = (z: number) => Math.min(40 / z, EDGE);

/** Where to show a camera that a drag has pushed past the bounds. It resists, and never leaves the plate. */
export function rubber(c: Cam, v: View, p: Plate, l: Limits): Cam {
  const z = clamp(c.z, l.zMin, l.zMax);
  const s = slack(v, p, z);
  const m = maxOvershoot(z);
  const band = (val: number, lo: number, hi: number) =>
    val < lo ? lo - Math.min(m, (lo - val) * 0.35) : val > hi ? hi + Math.min(m, (val - hi) * 0.35) : val;
  return { z, x: band(c.x, s.cx - s.x, s.cx + s.x), y: band(c.y, s.cy - s.y, s.cy + s.y) };
}

export function toWorld(c: Cam, v: View, sx: number, sy: number) {
  return { x: (sx - v.w / 2) / c.z + c.x, y: (sy - v.h / 2) / c.z + c.y };
}

export function toScreen(c: Cam, v: View, wx: number, wy: number) {
  return { x: (wx - c.x) * c.z + v.w / 2, y: (wy - c.y) * c.z + v.h / 2 };
}

/** Camera at zoom z that keeps the world point under screen point (sx, sy) where it is. */
export function zoomAround(c: Cam, v: View, sx: number, sy: number, z: number): Cam {
  const w = toWorld(c, v, sx, sy);
  return { z, x: w.x - (sx - v.w / 2) / z, y: w.y - (sy - v.h / 2) / z };
}

/** The resting view: Tribe Center (anchor) at 58% of the height, sized per device. */
export function homeCam(v: View, l: Limits, phone: boolean, anchor = { x: 0, y: 180 }): Cam {
  const z = clamp(phone ? (v.w >= v.h ? 0.38 : 0.3) : clamp(v.w / 1900, 0.5, 0.8), l.zMin, l.zMax);
  return { z, x: anchor.x, y: anchor.y - (0.08 * v.h) / z };
}

/** A camera that fits a world box in the view with some room for the HUD, inside the zoom limits. */
export function fitCam(v: View, l: Limits, box: { l: number; r: number; t: number; b: number }, pad = 1.12): Cam {
  const w = (box.r - box.l) * pad, h = (box.b - box.t) * pad;
  const z = clamp(Math.min(v.w / w, (v.h - 120) / h), l.zMin, l.zMax);
  return { z, x: (box.l + box.r) / 2, y: (box.t + box.b) / 2 };
}

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export type Flight = { from: Cam; to: Cam; t0: number; dur: number; hop: number };

/** Plan a fly-to: 600–1200 ms by distance, with a small zoom-out "hop" for long trips. */
export function startFlight(from: Cam, to: Cam, v: View, now: number, dur?: number): Flight {
  const d = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.z, to.z);
  const span = Math.max(v.w, v.h);
  return {
    from,
    to,
    t0: now,
    dur: dur ?? clamp(500 + d * 0.4, 600, 1200),
    hop: d > 1.2 * span ? Math.min(0.25, (d / span) * 0.08) : 0,
  };
}

export function flightAt(f: Flight, now: number): { cam: Cam; done: boolean } {
  const t = clamp((now - f.t0) / f.dur, 0, 1);
  const e = easeInOutCubic(t);
  const lz = Math.log(f.from.z) + (Math.log(f.to.z) - Math.log(f.from.z)) * e;
  const z = Math.exp(lz) * (1 - f.hop * Math.sin(Math.PI * t));
  return { cam: { x: f.from.x + (f.to.x - f.from.x) * e, y: f.from.y + (f.to.y - f.from.y) * e, z }, done: t >= 1 };
}

export type Sample = { t: number; x: number; y: number };

/** Release velocity in screen px per ms, from pointer samples in the last 80 ms. */
export function releaseVelocity(samples: Sample[], now: number) {
  const recent = samples.filter((s) => now - s.t <= 80);
  if (recent.length < 2) return { vx: 0, vy: 0 };
  const a = recent[0];
  const b = recent[recent.length - 1];
  const dt = Math.max(8, b.t - a.t);
  return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
}
