// Districts 3–5 (v15): writes the repaint prompt for every crop of district n (design/raw3/d<n>-prompts.json): the
// shared style brief plus how many new plots the crop holds (so the model adds none of its own) and, near the bay,
// that the water stays water.
// Usage: node scripts/dn-prompts.mjs <3|4|5>
import { readFileSync, writeFileSync } from "node:fs";
const n = Number(process.argv[2]);
const { crops } = JSON.parse(readFileSync(`design/raw3/d${n}-crops.json`, "utf8"));
const out = {};
for (const c of crops) {
  const plots = c.lots
    ? `There ${c.lots === 1 ? "is exactly 1 new plot" : `are exactly ${c.lots} new plots`} marked in this image (a flat light-green diamond inside a dark green oval; one may be cut by the image edge). Keep each exactly where it is and the same size, and render it as an empty landscaped garden plot: a flat, neatly mown lawn diamond edged with a thin pale stone kerb, framed by a clipped round hedge ring with small flower beds, a few trees just outside the hedge, and one short paved path linking the ring to the nearest park path. Put no building, slab, structure, furniture or object on the plots. Add no other new plots, hedge rings or slabs anywhere.`
    : "There are no new plots in this image: add no plots, hedge rings, lawn diamonds or slabs anywhere.";
  const bay = c.bay > 0
    ? " The open blue water is the bay: keep every part of it open water (turn none of it into land or islands), with a pale stone promenade and a few small jetties along its curved shore."
    : "";
  out[c.id] = "Edit this image. It is a crop of a painted aerial isometric view of a city park" + (c.bay > 0 ? " by a bay" : "") +
    " (soft realistic painterly style, warm daylight from the upper left). Repaint it in exactly the same style, camera angle, scale and colours. " +
    "The plain, flat green areas are unfinished parkland: paint them fully as park, with lawns, curving pale paths, clumps of trees and the odd small pond, matching the detailed park, and leave no faded or half-visible buildings in them." +
    bay + " " + plots +
    " Keep everything else as it is: the white slabs and the garden plots already painted, the plaza, the tree-lined avenue, the paths, ponds and trees, and the city buildings at the edge (sharpen them in the same style). No people, animals, cars or text.";
}
writeFileSync(`design/raw3/d${n}-prompts.json`, JSON.stringify(out, null, 2));
console.log(`wrote ${Object.keys(out).length} prompts`);
