import { currentUser } from "@/lib/auth";
import { clanMembers } from "@/lib/community";
import { fail, json } from "@/lib/http";
import { avatarUrl, builderCard, projectBanner, ownedProjects, projectMeta, scoreboard } from "@/lib/social";
import { all } from "@/lib/store";

/** v16: every project in the city as a card for Browse Projects (sorted by reputation), plus what you've joined. */
export async function GET() {
  const u = await currentUser();
  const [{ projects, builders, users, rooms }, members, myVotes] = await Promise.all([
    scoreboard(), clanMembers(), u ? all<{ id: string; value: number }>("votes") : Promise.resolve([]),
  ]);
  const byId = new Map(users.map((x) => [x.id, x]));
  const mineVote = new Map(myVotes.filter((v) => v.id.endsWith(`:${u?.id}`)).map((v) => [v.id.slice(0, v.id.indexOf(":")), v.value]));
  const joined = new Set(u ? members.filter((m) => m.userId === u.id).map((m) => m.slug) : []);
  const list = await Promise.all(
    rooms.filter((r) => r.live && r.gx !== null).map(async (r) => {
      const p = r.live!.profile, s = projects.get(r.slug)!, meta = await projectMeta(r);
      const owner = r.ownerId ? byId.get(r.ownerId) : meta.coOwners[0] ? byId.get(meta.coOwners[0]) : null;
      return {
        slug: r.slug, name: p.name, tagline: p.tagline, category: p.category, logo: p.logo ?? null, accent: p.accent ?? "#3ee08a",
        image: p.billboard ?? null, banner: projectBanner(r.slug, meta.banner, p), about: meta.about || p.story, location: p.location ?? "",
        owner: owner ? { id: owner.id, name: owner.name, avatar: avatarUrl(owner) } : p.owner ? { id: null, name: p.owner, avatar: null } : null,
        verified: !!r.approvedAt, rep: s.rep, up: s.up, down: s.down, members: s.members, votes: r.votes,
        joined: joined.has(r.slug) || r.ownerId === u?.id, myVote: mineVote.get(r.id) ?? 0, mine: !!u && (r.ownerId === u.id || meta.coOwners.includes(u.id)),
        approvedAt: r.approvedAt,
      };
    }),
  );
  list.sort((a, b) => b.rep - a.rep);
  return json({
    projects: list,
    me: u ? { ...builderCard(u, builders.get(u.id)), owned: (await ownedProjects(u)).map((r) => r.slug), listed: !!u.listingPaidAt } : null,
  });
}

export async function POST() {
  return fail("Use /api/projects/<slug>", 405);
}
