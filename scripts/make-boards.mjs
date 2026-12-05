// Landing-page screenshots -> small billboard images in public/brands/<slug>/
import sharp from "sharp";
import fs from "fs";
const slugs = ["colateral","breezedeploy","vital","dollarvibeclub","b2g-pomodoro","novafront","hey-quad","yiplabs","vestige","tommyyipxyz"];
for (const s of slugs) {
  const src = `design/brands/${s}/landing.png`;
  if (!fs.existsSync(src)) { console.log("missing", s); continue; }
  fs.mkdirSync(`public/brands/${s}`, { recursive: true });
  await sharp(src).resize(640, 400, { fit: "cover", position: "top" }).jpeg({ quality: 78, mozjpeg: true }).toFile(`public/brands/${s}/board.jpg`);
  console.log("ok", s);
}
