import { ArtError, pngFrom, processRoomPng } from "@/lib/art";
import { draftView, touchDraft } from "@/lib/drafts";
import { bearerMember, fail, json } from "@/lib/http";

/** Room art: a raw PNG body (Content-Type: image/png), or JSON { url | base64 | png_base64 }. */
export async function POST(req: Request) {
  const m = await bearerMember(req);
  if ("res" in m) return m.res;
  try {
    const type = req.headers.get("content-type") ?? "";
    const buf = type.includes("application/json") ? await pngFrom(await req.json()) : Buffer.from(await req.arrayBuffer());
    const { art, warnings } = await processRoomPng(buf);
    const r = await touchDraft(m.user, "api", { art });
    return json({ ...draftView(r), warnings });
  } catch (e) {
    if (e instanceof ArtError) return fail(e.message, 422);
    throw e;
  }
}
