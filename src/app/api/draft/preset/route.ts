import { z } from "zod";
import { choosePresets } from "@/lib/choose";
import { fail, json, sessionMember } from "@/lib/http";
import { BUILDING_PRESETS, buildingArt } from "@/lib/presets";

// v18.4: the wizard's preset building picker (session cookie). Logos and banners have their own endpoints.
export async function GET() {
  // v18.5: the picker's tiles are small, so they get the 320 px files (AVIF, WebP as the fallback): ~5 KB each, not ~20
  return json({
    buildings: BUILDING_PRESETS.map((b) => {
      const a = buildingArt(b.id);
      const at = (ext: string) => (a ? `${a.base}-320.${ext}?v=${a.v}` : "");
      return { ...b, img: at("webp"), avif: at("avif") };
    }),
  });
}

const Body = z.object({ building: z.string().max(40).optional(), logo: z.string().max(40).optional(), banner: z.string().max(40).optional() });
export async function POST(req: Request) {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Pick a building.");
  const out = await choosePresets(m.user, "web", b.data);
  return "error" in out ? fail(out.error!, 422) : json(out.view);
}
