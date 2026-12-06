import { currentUser } from "@/lib/auth";
import { json } from "@/lib/http";
import { builderCard, hearts, scoreboard, type ProjectMeta } from "@/lib/social";
import { all } from "@/lib/store";

/** v16: Browse Builders: everyone in Vibe Tribe as a card, with reputation and level. Never emails. */
export async function GET(req: Request) {
  const u = await currentUser();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
  const [{ builders, users, rooms }, hs] = await Promise.all([scoreboard(), hearts()]);
  const mine = new Set(u ? hs.filter((h) => h.from === u.id).map((h) => h.to) : []);
  const metas = await all<ProjectMeta>("projectMeta");
  const coOf = new Map(metas.map((m) => [m.id, m.coOwners ?? []]));
  const owns = (id: string) => rooms.filter((r) => r.live && r.gx !== null && (r.ownerId === id || coOf.get(r.id)?.includes(id))).map((r) => r.live!.profile.name);
  const list = users
    .filter((x) => !q || x.name.toLowerCase().includes(q) || (x.headline ?? "").toLowerCase().includes(q))
    .map((x) => ({ ...builderCard(x, builders.get(x.id), { owns: owns(x.id) }), hearted: mine.has(x.id), me: x.id === u?.id }))
    .sort((a, b) => b.rep - a.rep);
  return json({ builders: list });
}
