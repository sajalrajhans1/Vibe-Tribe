// v15: the city grows in up to five districts. Each district adds a ring of plots around the last one; the city
// shows the smallest district that still has a free plot, so a new district (and its empty plots) appears the moment
// the previous one fills up. A district's plots only exist once its ground is painted (scripts/make-lots.mjs, d2-*).
import LOTS_META from "./lots-meta.json";
import LOTS_JSON from "./lots.json";

type Cell = [number, number];
const meta = LOTS_META as unknown as { brands: Record<string, Cell>; open: Cell[]; d2: Cell[]; d3?: Cell[]; d4?: Cell[]; d5?: Cell[] };

// a district only opens once its ground is painted and its lots are in lots.json (scripts/dn-*.mjs add them)
const BUILT = new Set((LOTS_JSON as Cell[]).map(([x, y]) => `${x},${y}`));
const built = (l: Cell[] = []) => l.filter(([x, y]) => BUILT.has(`${x},${y}`));

/** Plots added by each district, in the order they are handed out. */
export const DISTRICT_LOTS: Cell[][] = [
  [...Object.values(meta.brands), ...meta.open],
  meta.d2,
  built(meta.d3),
  built(meta.d4),
  built(meta.d5),
].filter((l, i) => i === 0 || l.length);

export const MAX_DISTRICT = DISTRICT_LOTS.length;
const key = ([x, y]: Cell) => `${x},${y}`;
const DISTRICT_OF = new Map(DISTRICT_LOTS.flatMap((lots, i) => lots.map((c) => [key(c), i + 1] as const)));
export const districtOf = (c: Cell) => DISTRICT_OF.get(key(c)) ?? MAX_DISTRICT;

/** The district to show: big enough for every placed room, and the first one that still has a free plot. */
export function currentDistrict(placed: Cell[], open: Cell[]) {
  const reach = Math.max(1, ...placed.map(districtOf));
  const free = new Set(open.map(key));
  for (let d = reach; d <= MAX_DISTRICT; d++) if (DISTRICT_LOTS[d - 1].some((c) => free.has(key(c)))) return d;
  return MAX_DISTRICT;
}

/** Free plots inside the shown district (district n includes all plots of 1..n). */
export function shownPlots(open: Cell[], district: number) {
  return open.filter((c) => districtOf(c) <= district);
}
