import { ArtError, processRoomPng } from "@/lib/art";
import { draftView, touchDraft } from "@/lib/drafts";
import { fail, json, sessionMember } from "@/lib/http";

/** The website route: a transparent PNG from the dashboard (multipart field "file"). Creates or updates the draft. */
export async function POST(req: Request) {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return fail("Choose a PNG file to upload.");
  try {
    const { art, warnings } = await processRoomPng(Buffer.from(await file.arrayBuffer()));
    const r = await touchDraft(m.user, "upload", { art });
    return json({ ...draftView(r), warnings });
  } catch (e) {
    if (e instanceof ArtError) return fail(e.message, 422);
    throw e;
  }
}
