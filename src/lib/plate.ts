// The painted world plate and its LOD tiles (docs/world-v2-plan.md 7.3). world-plate.json is written by
// scripts/make-plate.mjs. v14: once district 1 is full the city opens district 2, a wider plate
// (world-plate-d2.json, make-plate.mjs --d2) with the first plate unchanged in its middle.
import PLATE_JSON from "./world-plate.json";
import PLATE_D2_JSON from "./world-plate-d2.json";
import type { Cam, View } from "./camera";

export type PlateLevel = { id: string; pxPerUnit: number; cols: number; rows: number; tileW: number; tileH: number };
export type PlateInfo = { w: number; h: number; cx: number; cy: number; v: string; levels: PlateLevel[] };

export const PLATE = PLATE_JSON as PlateInfo;
export const PLATE_D2 = PLATE_D2_JSON as PlateInfo;
export const plateFor = (district: number) => (district >= 2 ? PLATE_D2 : PLATE);

/** World rectangle of tile (c, r) of a level. */
export function tileRect(p: PlateInfo, l: PlateLevel, c: number, r: number) {
  const w = p.w / l.cols, h = p.h / l.rows;
  return { x: p.cx - p.w / 2 + c * w, y: p.cy - p.h / 2 + r * h, w, h };
}

export function tileUrl(p: PlateInfo, l: PlateLevel, c: number, r: number, ext: "avif" | "webp") {
  return l.cols === 1 ? `/world/${l.id}.${ext}?v=${p.v}` : `/world/${l.id}/${c}-${r}.${ext}?v=${p.v}`;
}

/** Keys ("c-r") of the tiles of a level that the view (grown by `margin`, a fraction of its size) touches. */
export function visibleTiles(p: PlateInfo, l: PlateLevel, cam: Cam, view: View, margin = 0) {
  const X0 = p.cx - p.w / 2, Y0 = p.cy - p.h / 2;
  const hw = (view.w / 2 / cam.z) * (1 + margin), hh = (view.h / 2 / cam.z) * (1 + margin);
  const tw = p.w / l.cols, th = p.h / l.rows;
  const c0 = Math.max(0, Math.floor((cam.x - hw - X0) / tw)), c1 = Math.min(l.cols - 1, Math.floor((cam.x + hw - X0) / tw));
  const r0 = Math.max(0, Math.floor((cam.y - hh - Y0) / th)), r1 = Math.min(l.rows - 1, Math.floor((cam.y + hh - Y0) / th));
  const out: string[] = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push(`${c}-${r}`);
  return out;
}

/** The coarsest level sharp enough for `need` screen px per world unit (z · dpr). */
export function pickLevel(p: PlateInfo, need: number) {
  return p.levels.find((l) => l.pxPerUnit >= 0.8 * need) ?? p.levels[p.levels.length - 1];
}
