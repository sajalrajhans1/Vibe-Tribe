// Scenery cut-outs -> small, slightly muted WebPs in public/scenery (members' rooms stay the most colourful).
// Usage: node scripts/optimize-scenery.mjs design/scenery/<name>-cut.png ...
import sharp from "sharp";
import fs from "fs";
fs.mkdirSync("public/scenery", { recursive: true });
for (const f of process.argv.slice(2)) {
  const name = f.split(/[\/]/).pop().replace(/-cut\.png$/, "");
  const r = await sharp(f).resize({ width: 400 }).modulate({ saturation: 0.8, brightness: 0.98 })
    .webp({ quality: 68, alphaQuality: 70, effort: 6 }).toFile(`public/scenery/${name}.webp`);
  console.log(name, Math.round(r.size / 1024) + "KB");
}
