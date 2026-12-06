// Districts 3–5 (v15): picks district n's lots, a ring around district n-1's park, and writes them to
// src/lib/lots-meta.json as `d<n>`. A lot must sit in the new park (past the old one), clear of the avenue, the
// bay, the plate's edges and every other lot. They are handed out nearest the middle first.
// Usage: node scripts/dn-lots.mjs <n> [--max 16]
import { writeFileSync } from "node:fs";
import { baysUpTo, cell, inEllipse, lotsMeta, lotsUpTo, parkOf, plateOf } from "./dn-geom.mjs";

const n = Number(process.argv[2]);
if (!(n >= 3 && n <= 5)) throw new Error("usage: node scripts/dn-lots.mjs <3|4|5>");
const max = Number(process.argv[process.argv.indexOf("--max") + 1]) || { 3: 16, 4: 20, 5: 24 }[n];
const meta = lotsMeta();
const P = plateOf(n), prev = parkOf(plateOf(n - 1)), park = parkOf(P), bays = baysUpTo(n);
const metric = (e, [x, y]) => Math.hypot((x - e.cx) / e.a, (y - e.cy) / e.b);
const taken = lotsUpTo(n - 1, meta).map(cell);
const clear = (p, others) => others.every(([x, y]) => ((p[0] - x) / 1050) ** 2 + ((p[1] - y) / 525) ** 2 >= 1);

const cands = [];
for (let gx = -40; gx <= 40; gx++)
  for (let gy = -40; gy <= 40; gy++) {
    const p = cell([gx, gy]), [x, y] = p;
    if (Math.abs(x) > P.w / 2 - 650 || y < P.cy - P.h / 2 + 800 || y > P.cy + P.h / 2 - 380) continue;
    if (Math.abs(x) < 480) continue; // the tree-lined avenue
    if (metric(prev, p) < 0.93 || metric(park, p) > 0.97) continue;
    if (bays.some((b) => inEllipse(b, p, 420))) continue;
    cands.push({ c: [gx, gy], p, m: metric(prev, p) });
  }
cands.sort((a, b) => a.m - b.m || a.p[0] - b.p[0]);
const picked = [];
for (const k of cands) {
  if (picked.length >= max) break;
  if (clear(k.p, [...taken, ...picked.map((q) => q.p)])) picked.push(k);
}
meta[`d${n}`] = picked.map((q) => q.c);
writeFileSync("src/lib/lots-meta.json", JSON.stringify(meta) + "\n");
console.log(`district ${n}: ${picked.length} lots (of ${cands.length} candidates):`, JSON.stringify(meta[`d${n}`]));
