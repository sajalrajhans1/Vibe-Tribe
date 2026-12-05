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
export function placeArt(art: RoomArt, x: number, y: number, cells = 1, fill = FILL) {
  const s = (TILE_W * cells * fill) / Math.max(1, art.right - art.left);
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

// ---------- the visible world ----------
// The map is a fixed rectangle of city (in world pixels) centred on Tribe Center. Every cell inside it
// is filled: member rooms, open plots, or ambient scenery. The camera may never show anything outside it.
export const WORLD = { cx: 0, cy: TILE_H, hx: 1650, hy: 950 };

/** All cells whose diamond lies fully inside the world rectangle. */
export function worldCells() {
  const out: [number, number][] = [];
  for (let gx = -14; gx <= 15; gx++)
    for (let gy = -14; gy <= 15; gy++) {
      const c = cellCenter(gx, gy);
      if (Math.abs(c.x - WORLD.cx) <= WORLD.hx - TILE_W / 2 && Math.abs(c.y - WORLD.cy) <= WORLD.hy - TILE_H / 2) out.push([gx, gy]);
    }
  return out;
}

export const MAX_ZOOM = 2.4;

/** Keep the camera inside the world: no empty canvas at any zoom or pan. */
export function clampCam(c: { x: number; y: number; z: number }, view: { w: number; h: number }) {
  const minZ = Math.max(0.4, view.w / (2 * WORLD.hx), view.h / (2 * WORLD.hy));
  const z = Math.min(MAX_ZOOM, Math.max(minZ, c.z));
  const mx = WORLD.hx - view.w / 2 / z;
  const my = WORLD.hy - view.h / 2 / z;
  return {
    z,
    x: Math.min(WORLD.cx + mx, Math.max(WORLD.cx - mx, c.x)),
    y: Math.min(WORLD.cy + my, Math.max(WORLD.cy - my, c.y)),
  };
}

/** Stable pseudo-random number in [0,1) for a cell, so scenery never reshuffles between visits. */
export function cellHash(gx: number, gy: number) {
  let h = (gx * 374761393 + gy * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
