import type { RoomArt } from "./types";

// One map cell is a 2:1 diamond, TILE_W wide and TILE_H tall (world pixels at zoom 1).
export const TILE_W = 360;
export const TILE_H = 180;
export const LEVEL_H = 34; // height of one extra "tower" slab
export const VOTES_PER_LEVEL = 10;
export const FILL = 0.7; // slab width relative to the cell; the rest is sidewalk + road
export const PLAZA_FILL = 1.12; // Tribe Center uses almost its whole 2x2 footprint

/** World position of the centre of cell (gx, gy). */
export function cellCenter(gx: number, gy: number) {
  const cx = gx + 0.5;
  const cy = gy + 0.5;
  return { x: ((cx - cy) * TILE_W) / 2, y: ((cx + cy) * TILE_H) / 2 };
}

/** Where to draw a room image so its slab sits on the diamond at (x, y). `cells` = 2 for the plaza. */
export function placeArt(art: RoomArt, x: number, y: number, cells = 1, fill = art.fill ?? FILL) {
  const s = (TILE_W * cells * fill) / Math.max(1, art.right - art.left);
  const sy = art.sy ?? 1;
  return {
    scale: s,
    left: x - ((art.left + art.right) / 2) * s,
    top: y - art.cornerY * s * sy,
    width: art.w * s,
    height: art.h * s * sy,
  };
}

export function towerLevels(votes: number) {
  return Math.max(0, Math.min(6, Math.floor(Math.max(0, votes) / VOTES_PER_LEVEL)));
}

/** Diamond polygon points for a cells-by-cells block starting at (gx, gy), shrunk by k. */
export function diamond(gx: number, gy: number, cells = 1, k = 1) {
  const c = cellCenter(gx + (cells - 1) / 2, gy + (cells - 1) / 2);
  const w = (TILE_W / 2) * cells * k;
  const h = (TILE_H / 2) * cells * k;
  return `${c.x},${c.y - h} ${c.x + w},${c.y} ${c.x},${c.y + h} ${c.x - w},${c.y}`;
}

/** World-space corners of cell (gx, gy): top, right, bottom, left. */
export function cellCorners(gx: number, gy: number) {
  const c = cellCenter(gx, gy);
  return {
    top: { x: c.x, y: c.y - TILE_H / 2 },
    right: { x: c.x + TILE_W / 2, y: c.y },
    bottom: { x: c.x, y: c.y + TILE_H / 2 },
    left: { x: c.x - TILE_W / 2, y: c.y },
  };
}
