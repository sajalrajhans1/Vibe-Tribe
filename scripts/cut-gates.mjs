// v16.9: the "make an account" popup scenes (design/raw16/gates-mascot.png, 3×2 on white) → public/ui/gate-<kind>.webp.
// Each cell is trimmed to its drawing, then centred on white at 560×440 (the popup card is white too).
import sharp from "sharp";
const src = "design/raw16/gates-mascot.png";
const kinds = ["join", "chat", "friends", "meet", "build", "account"];
const { width: W, height: H } = await sharp(src).metadata();
const cw = Math.floor(W / 3), ch = Math.floor(H / 2);
for (const [i, k] of kinds.entries()) {
  const cell = await sharp(src).extract({ left: (i % 3) * cw, top: Math.floor(i / 3) * ch, width: cw, height: ch }).png().toBuffer();
  const art = await sharp(cell).trim({ background: "#ffffff", threshold: 18 }).png().toBuffer();
  const fit = await sharp(art).resize(500, 380, { fit: "inside" }).png().toBuffer();
  const out = await sharp({ create: { width: 560, height: 440, channels: 3, background: "#ffffff" } })
    .composite([{ input: fit, gravity: "center" }]).webp({ quality: 84, effort: 6 }).toFile(`public/ui/gate-${k}.webp`);
  console.log(k, out.size);
}
