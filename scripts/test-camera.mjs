// D1 check: the camera can never show anything outside the painted plate.
// Usage: node scripts/test-camera.mjs   (Node 22.18+ runs the .ts import directly)
import { limits, clampCam, rubber, homeCam, startFlight, flightAt, EDGE } from "../src/lib/camera.ts";

// v7: the camera bounds (World.tsx BOUNDS): the outer city, a little inside its edges
const PLATE = { w: 7743 * 0.74, h: 4322 * 0.72, cx: 0, cy: 180, inner: { w: 4800 * 0.94, h: 2679 * 0.9, cx: 0, cy: 180 }, zIn: [0.3, 0.5] };
const VIEWS = [
  { w: 1440, h: 900, phone: false },
  { w: 1920, h: 1080, phone: false },
  { w: 844, h: 390, phone: true },
  { w: 390, h: 844, phone: true },
];

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function inside(c, v, inset) {
  const hw = v.w / 2 / c.z, hh = v.h / 2 / c.z, e = 1e-6;
  return (
    c.x - hw >= PLATE.cx - PLATE.w / 2 + inset - e &&
    c.x + hw <= PLATE.cx + PLATE.w / 2 - inset + e &&
    c.y - hh >= PLATE.cy - PLATE.h / 2 + inset - e &&
    c.y + hh <= PLATE.cy + PLATE.h / 2 - inset + e
  );
}

let fails = 0;
for (const v of VIEWS) {
  const l = limits(v, PLATE, v.phone);
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const raw = { z: l.zMin * 0.5 + rand() * (l.zMax * 1.5 - l.zMin * 0.5), x: rand() * 20000 - 10000, y: rand() * 20000 - 10000 };
    if (!inside(clampCam(raw, v, PLATE, l), v, EDGE)) bad++;
    if (!inside(rubber(raw, v, PLATE, l), v, 0)) bad++;
    const a = clampCam({ z: l.zMin + rand() * (l.zMax - l.zMin), x: rand() * 6000 - 3000, y: rand() * 3000 - 1500 }, v, PLATE, l);
    const b = clampCam({ z: l.zMin + rand() * (l.zMax - l.zMin), x: rand() * 6000 - 3000, y: rand() * 3000 - 1500 }, v, PLATE, l);
    const f = startFlight(a, b, v, 0);
    for (let t = 0; t <= f.dur; t += f.dur / 12) if (!inside(clampCam(flightAt(f, t).cam, v, PLATE, l), v, EDGE)) bad++;
  }
  const home = homeCam(v, l, v.phone);
  const settled = clampCam(home, v, PLATE, l);
  const plazaY = ((180 - settled.y) * settled.z + v.h / 2) / v.h;
  // a tiny clamp of the home view is fine as long as Tribe Center still sits a little below the middle
  const homeOk = inside(settled, v, EDGE) && plazaY > 0.5 && plazaY < 0.65;
  console.log(
    `${v.w}x${v.h}${v.phone ? " phone" : ""}: zMin ${l.zMin.toFixed(3)} zMax ${l.zMax} home z ${settled.z.toFixed(2)}, plaza at ${(plazaY * 100).toFixed(0)}% height, ${bad} failures${homeOk ? "" : ", BAD HOME VIEW"}`,
  );
  fails += bad + (homeOk ? 0 : 1);
}
console.log(fails ? `FAIL: ${fails}` : "PASS: the view never leaves the plate");
process.exit(fails ? 1 : 0);
