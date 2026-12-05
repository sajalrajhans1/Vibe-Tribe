// Writes src/lib/lots.json (v5): where member buildings stand. Each lot is a 2x2-cell landscaped compound centred
// on cell (gx, gy)'s centre; the building stands on its white pad. The plate is painted from these
// (scripts/make-guide.mjs), so changing them means repainting the plate.
// Order matters: free lots are handed out (and shown as construction sites) first to last.
// Usage: node scripts/make-lots.mjs
import { writeFileSync } from "node:fs";

// staggered rows 450 units apart (see docs/world-v2-plan.md and the layout notes in design/ASSETS.md)
export const BRAND_LOTS = {
  tommyyipxyz: [4, -3], dollarvibeclub: [-3, 4], breezedeploy: [1, 5], colateral: [0, -4], vestige: [-4, 0],
  "b2g-pomodoro": [5, 1], vital: [9, 2], "hey-quad": [-8, -1], novafront: [-3, -6], yiplabs: [4, 7],
};
// shown as construction sites while free, nearest the Tribe Center first
export const OPEN_LOTS = [[7, 4], [-6, -3], [2, -6], [-1, 7]];
// painted as small paved squares; they become construction sites once the open lots fill up
export const RESERVE_LOTS = [[7, -1], [-6, 2], [2, 9], [6, -5]];

const lots = [...OPEN_LOTS, ...RESERVE_LOTS, ...Object.values(BRAND_LOTS)];
writeFileSync("src/lib/lots.json", JSON.stringify(lots) + "\n");
writeFileSync("src/lib/lots-meta.json", JSON.stringify({ brands: BRAND_LOTS, open: OPEN_LOTS, reserve: RESERVE_LOTS }) + "\n");
console.log(`${lots.length} lots: ${OPEN_LOTS.length} open, ${RESERVE_LOTS.length} reserve, ${Object.keys(BRAND_LOTS).length} brand`);
