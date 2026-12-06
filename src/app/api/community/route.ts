import { z } from "zod";
import { currentUser, saveUser } from "@/lib/auth";
import {
  AVATARS, befriend, canRun, clanMembers, clanRoom, clanRooms, friendships, joinClan, leaveClan, meetings, myClans, people, person,
} from "@/lib/community";
import { fail, json } from "@/lib/http";

/** v15: everything the community panels need in one read: you, the clans (companies) and your friends. */
export async function GET() {
  const u = await currentUser();
  const [rooms, members, users, live] = await Promise.all([clanRooms(), clanMembers(), people(), meetings()]);
  const byId = new Map(users.map((x) => [x.id, x]));
  const count = new Map<string, number>();
  for (const m of members) count.set(m.slug, (count.get(m.slug) ?? 0) + 1);
  const clans = rooms
    .map((r) => {
      const p = r.live!.profile;
      const owner = r.ownerId ? byId.get(r.ownerId) : null;
      const ownerCounted = !r.ownerId || members.some((m) => m.slug === r.slug && m.userId === r.ownerId);
      return {
        slug: r.slug, name: p.name, tagline: p.tagline, category: p.category, logo: p.logo ?? null, accent: p.accent ?? "#3ee08a",
        votes: r.votes, members: (count.get(r.slug) ?? 0) + (ownerCounted ? 0 : 1),
        owner: owner?.name ?? p.owner ?? null, live: live.some((m) => m.slug === r.slug && m.status === "live"),
      };
    })
    .sort((a, b) => b.members - a.members || b.votes - a.votes);
  if (!u) return json({ me: null, clans, mine: [], friends: [] });
  const fs = await friendships(u.id);
  const friends = fs
    .map((f) => {
      const other = byId.get(f.a === u.id ? f.b : f.a);
      return other && { ...person(other), status: f.status, incoming: f.status === "pending" && f.requestedBy !== u.id };
    })
    .filter(Boolean);
  return json({ me: { ...person(u), email: u.email, listed: !!u.listingPaidAt }, clans, mine: await myClans(u), friends });
}

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("profile"), avatar: z.enum(AVATARS).optional(), bio: z.string().trim().max(160).optional() }),
  z.object({ action: z.literal("join"), slug: z.string() }),
  z.object({ action: z.literal("leave"), slug: z.string() }),
  z.object({ action: z.literal("kick"), slug: z.string(), userId: z.string() }),
  z.object({ action: z.literal("friend"), userId: z.string(), op: z.enum(["request", "accept", "decline", "remove"]) }),
]);

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return fail("Make a free account to join in.", 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Bad request");
  const d = b.data;
  if (d.action === "profile") {
    await saveUser({ ...u, ...(d.avatar && { avatar: d.avatar }), ...(d.bio !== undefined && { bio: d.bio }) });
    return json({ ok: true });
  }
  if (d.action === "join") {
    const r = await joinClan(d.slug, u);
    return "error" in r ? fail(r.error!, 404) : json({ ok: true });
  }
  if (d.action === "leave") {
    const room = await clanRoom(d.slug);
    if (room?.ownerId === u.id) return fail("You own this company, so you stay in its clan.", 409);
    await leaveClan(d.slug, u.id);
    return json({ ok: true });
  }
  if (d.action === "kick") {
    const room = await clanRoom(d.slug);
    if (!room || !canRun(room, u)) return fail("Only the company owner or an admin can remove people.", 403);
    if (d.userId === room.ownerId) return fail("The owner can't be removed.", 409);
    await leaveClan(d.slug, d.userId);
    return json({ ok: true });
  }
  const r = await befriend(u, d.userId, d.op);
  return "error" in r ? fail(r.error!, 422) : json(r);
}
