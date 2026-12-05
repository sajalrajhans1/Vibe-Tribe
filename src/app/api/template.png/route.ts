import { readFile } from "fs/promises";
import path from "path";

// The room template at its original size: the empty plot every room is built on (same footprint, camera, light).
export async function GET() {
  const png = await readFile(path.join(process.cwd(), "assets", "template.png"));
  return new Response(new Uint8Array(png), {
    headers: {
      "content-type": "image/png",
      "content-disposition": 'inline; filename="vibe-tribe-room-template.png"',
      "cache-control": "public, max-age=86400",
    },
  });
}
