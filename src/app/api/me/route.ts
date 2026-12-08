import { z } from "zod";
import { currentUser, saveUser } from "@/lib/auth";
import { isPictureRef } from "@/lib/avatars";
import { fail, json } from "@/lib/http";
import { builderCard, ownedProjects, REP_RULES, saveUpload, scoreboard } from "@/lib/social";
import { myRooms } from "@/lib/drafts";

/** v16: you: your card (with reputation and level), the projects you own, and how reputation is worked out. */
export async function GET() {
  const u = await currentUser();
  if (!u) return json({ me: null, rules: REP_RULES });
  const [{ builders, projects }, own, mine] = await Promise.all([scoreboard(), ownedProjects(u), myRooms(u)]);
  // v18: a project not in the city yet (being made, waiting for review, or sent back)
  const wip = mine.find((r) => r.id === u.activeRoom && !r.live) ?? mine.find((r) => !r.live);
  return json({
    me: {
      ...builderCard(u, builders.get(u.id), { owns: own.map((r) => r.live!.profile.name) }),
      email: u.email, listed: !!u.listingPaidAt, avatarRef: u.avatar ?? "", bannerRef: u.banner ?? "", bells: u.bells ?? [],
      progress: wip ? { slug: wip.slug, name: wip.draft?.profile.name ?? "", status: wip.status, sentBack: !!wip.reviewNote && wip.status !== "pending" } : null,
      owned: own.map((r) => ({ slug: r.slug, name: r.live!.profile.name, logo: r.live!.profile.logo ?? null, accent: r.live!.profile.accent ?? "#3ee08a", stats: projects.get(r.slug) })),
    },
    rules: REP_RULES,
  });
}

const Link = z.object({ label: z.string().trim().min(1).max(40), url: z.string().trim().url().max(300).refine((v) => /^https?:\/\//.test(v), "Links start with http") });
const Body = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  headline: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(280).optional(),
  location: z.string().trim().max(60).optional(),
  links: z.array(Link).max(5).optional(),
  avatar: z.string().max(8_000_000).optional(), // a preset name, or a data: URL to upload
  banner: z.string().max(8_000_000).optional(),
});

/** Update your profile (X-style: name, headline, bio, location, links, picture, banner). */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return fail("Sign in first.", 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(b.error.issues[0]?.message ?? "Bad request");
  const d = b.data;
  const pic = async (v: string | undefined, kind: "avatar" | "banner") => {
    if (v === undefined) return undefined;
    if (v.startsWith("data:")) return saveUpload(v, kind);
    if (v === "" || isPictureRef(v, kind)) return v;
    throw new Error("Pick a picture or upload one.");
  };
  try {
    const [avatar, banner] = await Promise.all([pic(d.avatar, "avatar"), pic(d.banner, "banner")]);
    const next = { ...u };
    for (const k of ["name", "headline", "bio", "location", "links"] as const) if (d[k] !== undefined) (next as Record<string, unknown>)[k] = d[k];
    if (avatar !== undefined) next.avatar = avatar || undefined;
    if (banner !== undefined) next.banner = banner || undefined;
    await saveUser(next);
    return json({ ok: true, avatar: next.avatar ?? "", banner: next.banner ?? "" });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Couldn't save that.", 422);
  }
}
