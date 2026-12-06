import { z } from "zod";
import { currentUser, type User } from "@/lib/auth";
import { areFriends, friendships } from "@/lib/community";
import { fail, json } from "@/lib/http";
import { builderCard, projectBanner, hearts, scoreboard, toggleHeart, type ProjectMeta } from "@/lib/social";
import { all, get } from "@/lib/store";

/** v16: one builder's profile: card, projects they own, and how you're connected. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const x = await get<User>("users", id);
  if (!x) return fail("No such builder.", 404);
  const u = await currentUser();
  const [{ builders, projects, rooms }, hs, fs] = await Promise.all([scoreboard(), hearts(), u ? friendships(u.id) : Promise.resolve([])]);
  const metas = await all<ProjectMeta>("projectMeta");
  const coOf = new Map(metas.map((m) => [m.id, m.coOwners ?? []]));
  const own = rooms.filter((r) => r.live && r.gx !== null && (r.ownerId === id || coOf.get(r.id)?.includes(id)));
  const f = fs.find((f) => f.a === id || f.b === id);
  return json({
    builder: builderCard(x, builders.get(id), { owns: own.map((r) => r.live!.profile.name) }),
    projects: own.map((r) => ({ slug: r.slug, name: r.live!.profile.name, tagline: r.live!.profile.tagline, logo: r.live!.profile.logo ?? null, banner: projectBanner(r.slug, metas.find((m) => m.id === r.id)?.banner, r.live!.profile), rep: projects.get(r.slug)?.rep ?? 100 })),
    hearted: !!u && hs.some((h) => h.from === u.id && h.to === id),
    friend: f ? (f.status === "accepted" ? "friends" : f.requestedBy === u?.id ? "sent" : "incoming") : "none",
    me: u?.id === id,
  });
}

/** Heart (favourite) a builder's profile, or take the heart back. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await currentUser();
  if (!u) return fail("Sign in to heart profiles.", 401);
  if (u.id === id) return fail("You can't heart your own profile.", 409);
  const b = z.object({ action: z.literal("heart") }).safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Bad request");
  if (!(await get<User>("users", id))) return fail("No such builder.", 404);
  const on = await toggleHeart(u, id);
  return json({ hearted: on, friends: await areFriends(u.id, id) });
}
