import { z } from "zod";
import { draftView, touchDraft } from "@/lib/drafts";
import { fail, json, sessionMember } from "@/lib/http";
import { saveUpload } from "@/lib/social";

const Body = z.object({ dataUrl: z.string().max(9_000_000) });

/** v18: the Add Project wizard's logo upload (the background is already removed in the browser). Saves it on the draft. */
export async function POST(req: Request) {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Choose a picture of your logo.");
  try {
    const logo = await saveUpload(b.data.dataUrl, "logo");
    return json(draftView(await touchDraft(m.user, "web", { profile: { logo } })));
  } catch (e) {
    return fail((e as Error).message || "That picture couldn't be read.", 422);
  }
}
