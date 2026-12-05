// Turns cut-out room PNGs into small WebPs for the web. Anchors in seed.ts stay in the
// original PNG pixel space: the map sizes images by CSS, so only the aspect ratio matters.
// Usage: node scripts/optimize-art.mjs <png> [<png> ...]   (writes <name>.webp next to it)
import sharp from "sharp";
for (const f of process.argv.slice(2)) {
  const wide = /plaza/.test(f) ? 960 : 560; // ~2x the largest on-screen size at normal zoom
  const out = f.replace(/\.png$/, ".webp");
  const r = await sharp(f).resize({ width: wide, withoutEnlargement: true }).webp({ quality: 74, alphaQuality: 80, effort: 6, smartSubsample: true }).toFile(out);
  console.log(out, Math.round(r.size / 1024) + "KB");
}
