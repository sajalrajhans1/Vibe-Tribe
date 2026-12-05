// node scripts/preview.mjs out.jpg a.png b.png ... -> side-by-side 640px previews
import sharp from "sharp";
const [out, ...ins] = process.argv.slice(2);
const S = 640;
const tiles = [];
for (const f of ins) tiles.push(await sharp(f).resize(S, S, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" }).jpeg().toBuffer());
await sharp({ create: { width: S * tiles.length, height: S, channels: 3, background: "#fff" } })
  .composite(tiles.map((input, i) => ({ input, left: i * S, top: 0 }))).jpeg({ quality: 80 }).toFile(out);
