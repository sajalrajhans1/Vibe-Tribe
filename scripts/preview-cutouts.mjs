// Show cutouts on a dark background with the measured slab corner line, for checking.
import sharp from "sharp";
const [out, ...items] = process.argv.slice(2);
const S = 360;
const tiles = [];
for (const it of items) {
  const [file, cy] = it.split("@");
  const img = sharp(file);
  const m = await img.metadata();
  const k = S / Math.max(m.width, m.height);
  const buf = await sharp(file).resize(Math.round(m.width * k), Math.round(m.height * k)).png().toBuffer();
  const line = Buffer.from(`<svg width="${S}" height="${S}"><line x1="0" x2="${S}" y1="${+cy * k}" y2="${+cy * k}" stroke="red" stroke-width="2"/></svg>`);
  tiles.push(await sharp({ create: { width: S, height: S, channels: 4, background: "#2a3a48" } }).composite([{ input: buf, left: 0, top: 0 }, { input: line }]).png().toBuffer());
}
const cols = 3;
await sharp({ create: { width: S * cols, height: S * Math.ceil(tiles.length / cols), channels: 3, background: "#000" } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * S, top: Math.floor(i / cols) * S }))).jpeg({ quality: 80 }).toFile(out);
