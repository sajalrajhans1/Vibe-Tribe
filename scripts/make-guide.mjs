// A02 (v5): draws the colour-coded layout guide that the world plate is painted from.
// It is an input for the image model only and never ships.
// Usage: node scripts/make-guide.mjs  ->  design/world/guide.png + guide.json + src/lib/world-shapes.json
//
// v5 (5 Dec 2026): one dense, finished-looking city in the spirit of a painted map. A huge Tribe Center plaza
// in a ring of trees, ten brand campuses and four building sites on staggered rows, a low garden quarter
// between them (so nothing painted stands taller than the buildings drawn over it), a city skyline behind,
// the sea and a beach upper right, a river and forest on the left. No ring road and no cars.
import sharp from "sharp";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { GEN, PLATE, S, toPx } from "./world-geom.mjs";

const META = JSON.parse(readFileSync("src/lib/lots-meta.json", "utf8"));

const C = {
  city: "#9AA3A8", garden: "#D9C7A0", street: "#F2ECDD", grounds: "#86BE6E", park: "#79B864", pond: "#5DB8D0", hedge: "#2F6B33", pad: "#FFFFFF", stone: "#E6DFCF",
  sea: "#3BA6C4", beach: "#EEDDAF", pier: "#B9875A", river: "#4FB3CF", bank: "#7FBF6A", bridge: "#D8D2C4",
  forest: "#2F6B3C", meadow: "#8FCB72", road: "#5B6168", trees: "#3F8A3A",
};

const f = (n) => n.toFixed(1);
const P = (p) => toPx(p).map(f).join(",");
const poly = (pts, fill, extra = "") => `<polygon points="${pts.map(P).join(" ")}" fill="${fill}" ${extra}/>`;
const line = (pts, stroke, width, extra = "") =>
  `<polyline points="${pts.map(P).join(" ")}" fill="none" stroke="${stroke}" stroke-width="${f(width * S)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const ellipse = ([x, y], rx, ry, fill, extra = "") => {
  const [px, py] = toPx([x, y]);
  return `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(rx * S)}" ry="${f(ry * S)}" fill="${fill}" ${extra}/>`;
};
/** Iso diamond centred on world point c, hw wide and hh tall (half sizes). */
const diamond = ([x, y], hw, hh) => [[x, y - hh], [x + hw, y], [x, y + hh], [x - hw, y]];
const cell = ([gx, gy]) => [(gx - gy) * 180, (gx + gy + 1) * 90];

const X0 = PLATE.cx - PLATE.w / 2 - 100, X1 = PLATE.cx + PLATE.w / 2 + 100;
const Y0 = PLATE.cy - PLATE.h / 2 - 100, Y1 = PLATE.cy + PLATE.h / 2 + 100;

// ---- water ----
const coast = [[600, Y0], [600, -1260], [1150, -960], [1700, -640], [2150, -340], [2500, -110], [X1, -40]];
const sea = [[600, Y0], [X1, Y0], ...coast.slice().reverse()];
const river = [[-1500, Y0], [-1500, -1260], [-1750, -900], [-2000, -560], [-2150, -120], [-2150, 350], [-2000, 750], [-1880, 1150], [-1800, Y1]];
const piers = [[1760, -600], [1960, -470], [2160, -335]].map(([x, y]) => [[x, y], [x + 150, y - 205]]);
const boardwalk = [[650, -1190], [1170, -905], [1720, -585], [2170, -285], [2520, -55]];
// ---- land ----
const forest = [[X0, Y0], ...river.slice(0, 6), [-2150, 200], [X0, 200]];
const meadow = [[X0, 200], [-2150, 200], ...river.slice(5), [X0, Y1]];
// a garden quarter fills the middle and the front, so everything painted in front of a campus stays low
const gardenQuarter = [[-1500, -900], [-200, -940], [600, -960], [1150, -940], [1700, -640], [2150, -340], [2500, -110], [X1, -40], [X1, Y1], [-1800, Y1], [-1880, 1150], [-2000, 750], [-2150, 350], [-2150, -120], [-2000, -560], [-1750, -900]];
// roads only where they lead out of town, crossing the river on bridges
const roads = [
  [[-1650, -160], [-1950, -190], [X0, -260]],
  [[-1350, 1330], [-1700, 1400], [X0, 1460]],
];
const bridges = [[[-2010, -180], [-2290, -210]], [[-1690, 1395], [-1950, 1430]]];
// the Tribe Center: a white foundation in a paved circle ringed by trees, avenues front and back
const PLAZA_C = [0, 180];
const avenues = [[[0, 610], [0, Y1]], [[0, -250], [0, Y0]]];

// seeded random, so the guide (and so the plate) is reproducible
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const lots = [];
const PAD_HW = 256, PAD_HH = 128; // a little under the building's plinth, so the pad hides under it
const campusList = [...Object.values(META.brands), ...META.open];
for (const c of campusList) {
  const p = cell(c);
  // every campus gets its own grounds: a lawn of a different size and offset, some with a pond or a grove
  const rx = 330 + rnd() * 90, ry = rx / 2 * (0.95 + rnd() * 0.15);
  const ox = (rnd() - 0.5) * 70, oy = (rnd() - 0.5) * 35;
  lots.push(ellipse([p[0] + ox, p[1] + oy + 10], rx, ry, C.grounds));
  const k = rnd();
  if (k < 0.35) lots.push(ellipse([p[0] + (rnd() < 0.5 ? -1 : 1) * (rx - 70), p[1] - ry * 0.35], 55, 27, C.pond));
  else if (k < 0.7) lots.push(ellipse([p[0] + (rnd() < 0.5 ? -1 : 1) * (rx - 60), p[1] - ry * 0.4], 70, 34, C.trees));
  lots.push(poly(diamond(p, PAD_HW, PAD_HH), C.pad));
}
for (const c of META.reserve) {
  const p = cell(c);
  // spare lots read as small paved squares until someone builds there
  lots.push(poly(diamond(p, 320, 160), C.stone));
  lots.push(poly(diamond(p, PAD_HW, PAD_HH), C.pad));
}

// the neighbourhood: narrow streets on the iso grid every 1.5 cells, tree clusters, a few parks with ponds
const streets = [];
for (let k = -24; k <= 24; k += 1.5) {
  const a = [(k + 20) * 180 - 20 * 180, 0];
  // lines of constant i and of constant j, long enough to cross the whole plate
  streets.push(line([[(k - -20) * 180, (k + -20) * 90], [(k - 20) * 180, (k + 20) * 90]], C.street, 26));
  streets.push(line([[(-20 - k) * 180, (-20 + k) * 90], [(20 - k) * 180, (20 + k) * 90]], C.street, 26));
  void a;
}
const clumps = [];
for (let n = 0; n < 260; n++) {
  const x = X0 + rnd() * (X1 - X0), y = Y0 + rnd() * (Y1 - Y0);
  const r = 22 + rnd() * 34;
  clumps.push(ellipse([x, y], r, r * 0.6, C.trees));
}
const parks = [[[-1000, -560], 210, 105], [[980, 900], 190, 95], [[-1500, 860], 170, 85], [[1650, -60], 150, 75], [[-280, -760], 150, 75]]
  .map(([c, rx, ry]) => ellipse(c, rx, ry, C.park) + ellipse([c[0] + rx * 0.15, c[1] + ry * 0.1], rx * 0.38, ry * 0.38, C.pond));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${GEN.w}" height="${GEN.h}" viewBox="0 0 ${GEN.w} ${GEN.h}">
<rect width="100%" height="100%" fill="${C.city}"/>
<clipPath id="q"><polygon points="${gardenQuarter.map(P).join(" ")}"/></clipPath>
${poly(gardenQuarter, C.garden)}
<g clip-path="url(#q)">
${streets.join("")}
${clumps.join("")}
${parks.join("")}
</g>
${poly(forest, C.forest)}
${poly(meadow, C.meadow)}
${line(river, C.bank, 330)}
${line(river, C.river, 150)}
${poly(sea, C.beach, `stroke="${C.beach}" stroke-width="${f(260 * S)}" stroke-linejoin="round"`)}
${poly(sea, C.sea)}
${line(boardwalk, C.pier, 26)}
${piers.map((p) => line(p, C.pier, 26)).join("\n")}
${roads.map((r) => line(r, C.road, 46)).join("\n")}
${bridges.map((b) => line(b, C.bridge, 70)).join("\n")}
${avenues.map((a) => line(a, C.trees, 150)).join("\n")}
${avenues.map((a) => line(a, C.stone, 90)).join("\n")}
${ellipse(PLAZA_C, 900, 450, C.trees)}
${ellipse(PLAZA_C, 845, 422, C.stone)}
${lots.join("\n")}
${poly(diamond(PLAZA_C, 640, 320), C.pad)}
</svg>`;

mkdirSync("design/world", { recursive: true });
await sharp(Buffer.from(svg)).png().toFile("design/world/guide.png");
writeFileSync("design/world/guide.json", JSON.stringify({ gen: GEN, plate: PLATE, pxPerUnit: S, plaza: toPx(PLAZA_C) }, null, 2));

// the app draws motion over the plate with the same shapes (water glints clipped to the sea and the river)
const r1 = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
writeFileSync("src/lib/world-shapes.json", JSON.stringify({ sea: r1(sea), river: r1(river), riverW: 150 }) + "\n");
console.log(`guide.png ${GEN.w}x${GEN.h} (${(1 / S).toFixed(2)} units/px); wrote src/lib/world-shapes.json`);
