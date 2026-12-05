import sharp from "sharp";
const [out, ...files] = process.argv.slice(2);
const W = 480, H = 252;
const tiles = await Promise.all(files.map(async (f) => ({ input: await sharp(f).resize(W, H, { fit: "contain", background: "#888" }).png().toBuffer() })));
const cols = 3, rows = Math.ceil(files.length / cols);
await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: "#fff" } })
  .composite(tiles.map((t, i) => ({ ...t, left: (i % cols) * W, top: Math.floor(i / cols) * H }))).jpeg({ quality: 80 }).toFile(out);
console.log("ok");
