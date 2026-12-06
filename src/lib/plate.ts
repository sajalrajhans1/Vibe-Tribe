// The painted world plate and its LOD tiles (docs/world-v2-plan.md 7.3). world-plate.json is written by
// scripts/make-plate.mjs. v14: once district 1 is full the city opens district 2, a wider plate
// (world-plate-d2.json, make-plate.mjs --d2) with the first plate unchanged in its middle.
import PLATE_JSON from "./world-plate.json";
import PLATE_D2_JSON from "./world-plate-d2.json";
import PLATE_D3_JSON from "./world-plate-d3.json";
import PLATE_D4_JSON from "./world-plate-d4.json";
import PLATE_D5_JSON from "./world-plate-d5.json";
import type { Cam, View } from "./camera";

// v16.2: `bleed` = extra source pixels each tile carries from its neighbours (see scripts/make-plate.mjs)
export type PlateLevel = { id: string; pxPerUnit: number; cols: number; rows: number; tileW: number; tileH: number; bleed?: number };
export type PlateInfo = { w: number; h: number; cx: number; cy: number; v: string; levels: PlateLevel[] };

export const PLATE = PLATE_JSON as PlateInfo;
export const PLATE_D2 = PLATE_D2_JSON as PlateInfo;
// v15: districts 3-5 (scripts/dn-*.mjs), each 2400 units wider, with a middle level so a whole-city view of a big
// plate never pulls in every full-detail tile
const PLATES = [PLATE, PLATE_D2, PLATE_D3_JSON, PLATE_D4_JSON, PLATE_D5_JSON] as PlateInfo[];
export const plateFor = (district: number) => PLATES[Math.min(Math.max(district, 1), PLATES.length) - 1];

/** Where a tile image goes (its rect grown by its bleed) and the soft edge to fade over that overlap. */
export function tileBox(p: PlateInfo, l: PlateLevel, c: number, r: number) {
  const t = tileRect(p, l, c, r);
  if (!l.bleed) return { x: t.x - 0.5, y: t.y - 0.5, w: t.w + 1, h: t.h + 1, mask: undefined as string | undefined };
  const b = l.bleed / l.pxPerUnit;
  const L = c > 0 ? b : 0, R = c < l.cols - 1 ? b : 0, T = r > 0 ? b : 0, B = r < l.rows - 1 ? b : 0;
  const w = t.w + L + R, h = t.h + T + B;
  const pc = (v: number, of: number) => `${((v / of) * 100).toFixed(3)}%`;
  // each edge with a neighbour fades from clear (at the image edge) to solid (at the tile's true edge); where two
  // tiles overlap, one is always solid, so the pair adds up to fully opaque and simply cross-fades
  const hz = `linear-gradient(to right, ${L ? "transparent" : "#000"}, #000 ${pc(L, w)}, #000 ${pc(w - R, w)}, ${R ? "transparent" : "#000"})`;
  const vt = `linear-gradient(to bottom, ${T ? "transparent" : "#000"}, #000 ${pc(T, h)}, #000 ${pc(h - B, h)}, ${B ? "transparent" : "#000"})`;
  return { x: t.x - L, y: t.y - T, w, h, mask: `${hz}, ${vt}` };
}

/** World rectangle of tile (c, r) of a level. */
export function tileRect(p: PlateInfo, l: PlateLevel, c: number, r: number) {
  const w = p.w / l.cols, h = p.h / l.rows;
  return { x: p.cx - p.w / 2 + c * w, y: p.cy - p.h / 2 + r * h, w, h };
}

export function tileUrl(p: PlateInfo, l: PlateLevel, c: number, r: number, ext: "avif" | "webp") {
  return l.cols === 1 ? `/world/${l.id}.${ext}?v=${p.v}` : `/world/${l.id}/${c}-${r}.${ext}?v=${p.v}`;
}

/** Keys ("<level id>/c-r") of the tiles of a level that the view (grown by `margin`, a fraction of its size) touches. */
export function visibleTiles(p: PlateInfo, l: PlateLevel, cam: Cam, view: View, margin = 0) {
  const X0 = p.cx - p.w / 2, Y0 = p.cy - p.h / 2;
  const hw = (view.w / 2 / cam.z) * (1 + margin), hh = (view.h / 2 / cam.z) * (1 + margin);
  const tw = p.w / l.cols, th = p.h / l.rows;
  const c0 = Math.max(0, Math.floor((cam.x - hw - X0) / tw)), c1 = Math.min(l.cols - 1, Math.floor((cam.x + hw - X0) / tw));
  const r0 = Math.max(0, Math.floor((cam.y - hh - Y0) / th)), r1 = Math.min(l.rows - 1, Math.floor((cam.y + hh - Y0) / th));
  const out: string[] = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push(`${l.id}/${c}-${r}`);
  return out;
}

/** The coarsest level sharp enough for `need` screen px per world unit (z · dpr). */
export function pickLevel(p: PlateInfo, need: number) {
  return p.levels.find((l) => l.pxPerUnit >= 0.8 * need) ?? p.levels[p.levels.length - 1];
}
