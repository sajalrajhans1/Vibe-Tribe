import { currentUser } from "@/lib/auth";
import { canRun, clanMembers, clanRoom, isMember, liveMeeting, people, peers, person } from "@/lib/community";
import { fail, json } from "@/lib/http";

/** v15: one clan: the company, its members (owner first, online next) and its live meeting. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const room = await clanRoom(slug);
  if (!room) return fail("That company isn't in the city.", 404);
  const u = await currentUser();
  const [members, users, meeting] = await Promise.all([clanMembers(slug), people(), liveMeeting(slug)]);
  const byId = new Map(users.map((x) => [x.id, x]));
  const ids = new Set(members.map((m) => m.userId));
  if (room.ownerId) ids.add(room.ownerId);
  const list = [...ids]
    .map((id) => byId.get(id))
    .filter((x): x is NonNullable<typeof x> => !!x)
    .map((x) => ({ ...person(x), owner: x.id === room.ownerId }))
    .sort((a, b) => Number(b.owner) - Number(a.owner) || Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
  return json({
    slug, profile: room.live!.profile, votes: room.votes, members: list, isMember: await isMember(slug, u, room), canRun: canRun(room, u),
    meeting: meeting && {
      id: meeting.id, title: meeting.title, host: byId.get(meeting.hostId)?.name ?? "Host", startedAt: meeting.startedAt, people: (await peers(meeting.id)).length,
    },
  });
}
