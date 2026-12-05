import type { RoomArt } from "./types";

// One map cell is a 2:1 diamond, TILE_W wide and TILE_H tall (world pixels at zoom 1).
export const TILE_W = 360;
export const TILE_H = 180;
export const LEVEL_H = 34; // height of one extra "tower" slab
export const VOTES_PER_LEVEL = 10;
const FILL = 0.94; // slab width relative to the cell, leaves a small street between blocks

/** World position of the centre of cell (gx, gy). */
export function cellCenter(gx: number, gy: number) {
  const cx = gx + 0.5;
  const cy = gy + 0.5;
  return { x: ((cx - cy) * TILE_W) / 2, y: ((cx + cy) * TILE_H) / 2 };
}

/** Where to draw a room image so its slab sits on the diamond at (x, y). `cells` = 2 for the plaza. */
export function placeArt(art: RoomArt, x: number, y: number, cells = 1) {
  const s = (TILE_W * cells * FILL) / Math.max(1, art.right - art.left);
  return {
    scale: s,
    left: x - ((art.left + art.right) / 2) * s,
    top: y - art.cornerY * s,
    width: art.w * s,
    height: art.h * s,
  };
}

export function towerLevels(votes: number) {
  return Math.max(0, Math.min(6, Math.floor(Math.max(0, votes) / VOTES_PER_LEVEL)));
}
