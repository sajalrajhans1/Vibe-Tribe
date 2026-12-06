// District 2 (v14): the starting canvas for the district-2 plate: the outer city (A22d) cut to the district-2 world
// and upscaled, with the finished first plate pasted unchanged in the middle.
// Usage: node scripts/d2-base.mjs [design/raw3/plate-v11.png] [design/raw3/outer-out-6.png] [design/raw3/d2-base.png]
import sharp from "sharp";
import OUTER from "../src/lib/world-outer.json" with { type: "json" };
import { D2, D2PX, P1_AT } from "./d2-geom.mjs";
const [p1 = "design/raw3/plate-v11.png", outerSrc = "design/raw3/outer-out-6.png", dst = "design/raw3/d2-base.png"] = process.argv.slice(2);
const om = await sharp(outerSrc).metadata();
const k = om.width / OUTER.w; // outer px per unit
const left = Math.round((D2.cx - D2.w / 2 - (OUTER.cx - OUTER.w / 2)) * k), top = Math.round((D2.cy - D2.h / 2 - (OUTER.cy - OUTER.h / 2)) * k);
const ring = await sharp(outerSrc).removeAlpha().extract({ left, top, width: Math.round(D2.w * k), height: Math.round(D2.h * k) })
  .resize(D2PX.w, D2PX.h, { fit: "fill", kernel: "lanczos3" }).toBuffer();
await sharp(ring).composite([{ input: await sharp(p1).removeAlpha().toBuffer(), left: P1_AT[0], top: P1_AT[1] }]).png().toFile(dst);
console.log(`wrote ${dst} ${D2PX.w}x${D2PX.h}, plate 1 at ${P1_AT}`);
