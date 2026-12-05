// The painted world plate and its LOD tiles (docs/world-v2-plan.md 7.3). world-plate.json is written by
// scripts/make-plate.mjs.
import PLATE_JSON from "./world-plate.json";
import type { Cam, View } from "./camera";

export type PlateLevel = { id: string; pxPerUnit: number; cols: number; rows: number; tileW: number; tileH: number };
export type PlateInfo = { w: number; h: number; cx: number; cy: number; v: string; levels: PlateLevel[] };

export const PLATE = PLATE_JSON as PlateInfo;
const X0 = PLATE.cx - PLATE.w / 2;
const Y0 = PLATE.cy - PLATE.h / 2;

/** World rectangle of tile (c, r) of a level. */
export function tileRect(l: PlateLevel, c: number, r: number) {
  const w = PLATE.w / l.cols, h = PLATE.h / l.rows;
  return { x: X0 + c * w, y: Y0 + r * h, w, h };
}

export function tileUrl(l: PlateLevel, c: number, r: number, ext: "avif" | "webp") {
  return l.cols === 1 ? `/world/${l.id}.${ext}?v=${PLATE.v}` : `/world/${l.id}/${c}-${r}.${ext}?v=${PLATE.v}`;
}

/** Keys ("c-r") of the tiles of a level that the view (grown by `margin`, a fraction of its size) touches. */
export function visibleTiles(l: PlateLevel, cam: Cam, view: View, margin = 0) {
  const hw = (view.w / 2 / cam.z) * (1 + margin), hh = (view.h / 2 / cam.z) * (1 + margin);
  const tw = PLATE.w / l.cols, th = PLATE.h / l.rows;
  const c0 = Math.max(0, Math.floor((cam.x - hw - X0) / tw)), c1 = Math.min(l.cols - 1, Math.floor((cam.x + hw - X0) / tw));
  const r0 = Math.max(0, Math.floor((cam.y - hh - Y0) / th)), r1 = Math.min(l.rows - 1, Math.floor((cam.y + hh - Y0) / th));
  const out: string[] = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push(`${c}-${r}`);
  return out;
}

/** The coarsest level sharp enough for `need` screen px per world unit (z · dpr). */
export function pickLevel(need: number) {
  return PLATE.levels.find((l) => l.pxPerUnit >= 0.8 * need) ?? PLATE.levels[PLATE.levels.length - 1];
}
