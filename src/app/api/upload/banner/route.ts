import { z } from "zod";
import { myRoom, touchDraft } from "@/lib/drafts";
import { fail, json, sessionMember } from "@/lib/http";
import { bannerUrl, isPictureRef } from "@/lib/avatars";
import { projectMeta, saveProjectMeta, saveUpload } from "@/lib/social";

// v18: the Add Project wizard's banner (the wide cover on the project page): an upload or one of the presets.
// It lives on the project page's settings, so it shows as soon as the project is approved.

export async function GET() {
  const m = await sessionMember();
  if ("res" in m) return m.res;
  const r = await myRoom(m.user);
  const picked = r ? (await projectMeta(r)).banner : undefined;
  return json({ banner: picked ? bannerUrl(r!.slug, picked) : null, ref: picked ?? "" });
}

const Body = z.union([z.object({ dataUrl: z.string().startsWith("data:image/").max(9_000_000) }), z.object({ preset: z.string().max(40) })]);

export async function POST(req: Request) {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Choose a picture or one of the banners.");
  if ("preset" in b.data && !isPictureRef(b.data.preset, "banner")) return fail("Pick one of the banners.");
  try {
    const ref = "dataUrl" in b.data ? await saveUpload(b.data.dataUrl, "banner") : b.data.preset;
    const r = await touchDraft(m.user, "web");
    await saveProjectMeta({ ...(await projectMeta(r)), banner: ref });
    return json({ banner: bannerUrl(r.slug, ref), ref });
  } catch (e) {
    return fail((e as Error).message || "That picture couldn't be read.", 422);
  }
}
