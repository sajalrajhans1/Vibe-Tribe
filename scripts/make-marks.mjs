// Brand marks: design/brands/<slug>/logo-ref.png (512 px on white, a prompt reference for Skycastle)
// and public/brands/<slug>/mark.webp (fits 128 px, transparent, for the floating name pins).
import sharp from "sharp";
import fs from "node:fs";

const SRC = {
  breezedeploy: "breezedeploy/logo.svg",
  colateral: "colateral/logo.svg",
  vital: "vital/icon.webp",
  novafront: "novafront/logo.svg",
  dollarvibeclub: "dollarvibeclub/logo.svg",
  "b2g-pomodoro": "b2g-pomodoro/logo.png",
  tommyyipxyz: "tommyyipxyz/logo.svg",
  "hey-quad": "hey-quad/icon.png",
  yiplabs: "yiplabs/icon.png",
  vestige: "vestige/logo.svg",
};

const load = (f) => sharp(`design/brands/${f}`, f.endsWith(".svg") ? { density: 1200 } : {});
const sheet = [];
for (const [slug, f] of Object.entries(SRC)) {
  const inner = await load(f).resize(420, 420, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const ref = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#ffffff" } })
    .composite([{ input: inner, gravity: "center" }]).png().toBuffer();
  fs.writeFileSync(`design/brands/${slug}/logo-ref.png`, ref);
  fs.mkdirSync(`public/brands/${slug}`, { recursive: true });
  const mark = await load(f).resize(128, 128, { fit: "inside" }).webp({ quality: 88, alphaQuality: 90 }).toBuffer();
  fs.writeFileSync(`public/brands/${slug}/mark.webp`, mark);
  sheet.push({ input: await sharp(ref).resize(256, 256).png().toBuffer(), left: (sheet.length % 5) * 256, top: Math.floor(sheet.length / 5) * 256 });
  console.log(slug, mark.length, "bytes");
}
await sharp({ create: { width: 1280, height: 512, channels: 3, background: "#ffffff" } }).composite(sheet).png()
  .toFile(process.argv[2] ?? "design/brands/marks-sheet.png");
