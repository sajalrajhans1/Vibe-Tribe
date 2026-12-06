import { z } from "zod";
import { get } from "@/lib/store";
import { currentUser, type User } from "@/lib/auth";
import { append, pruneSignals, read } from "@/lib/chat-store";
import { canRun, clanRoom, endMeeting, isMember, leaveMeeting, people, peers, person, touchPeer, type Meeting } from "@/lib/community";
import { fail, json } from "@/lib/http";

// v15 meetings: browsers connect to each other directly (WebRTC, a full mesh for small groups). This route is only the
// switchboard: who is in the meeting, and the offers/answers/ICE candidates each browser leaves for another one.

async function access(id: string, u: User | null) {
  const m = await get<Meeting>("meetings", id);
  if (!m) return { res: fail("No such meeting.", 404) };
  const room = await clanRoom(m.slug);
  if (!room) return { res: fail("That company isn't in the city.", 404) };
  if (!u) return { res: fail("Sign in first.", 401) };
  if (u.role !== "admin" && !(await isMember(m.slug, u, room))) return { res: fail("Join this clan to join its meetings.", 403) };
  return { m, room };
}

/** Poll: the people in the meeting and any signals left for you since `after`. Also your heartbeat. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await currentUser();
  const a = await access(id, u);
  if ("res" in a) return a.res;
  const url = new URL(req.url);
  const after = Math.max(0, Number(url.searchParams.get("after")) || 0);
  const inCall = url.searchParams.get("in") === "1";
  if (inCall && a.m.status === "live") await touchPeer(id, u!.id);
  const [list, users, signals] = await Promise.all([peers(id), people(), read(`sig:${id}:${u!.id}`, after, 200)]);
  const byId = new Map(users.map((x) => [x.id, x]));
  return json({
    meeting: { id: a.m.id, slug: a.m.slug, title: a.m.title, status: a.m.status, hostId: a.m.hostId, startedAt: a.m.startedAt },
    canEnd: canRun(a.room, u),
    peers: list.map((p) => ({ userId: p.userId, mic: p.mic, cam: p.cam, screen: p.screen, joinedAt: p.joinedAt, person: byId.get(p.userId) ? person(byId.get(p.userId)!) : null })),
    signals: signals.map((s) => ({ seq: s.seq, from: s.userId, data: JSON.parse(s.body) })),
  });
}

const MAX_PEOPLE = 8;
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("leave") }),
  z.object({ action: z.literal("end") }),
  z.object({ action: z.literal("state"), mic: z.boolean().optional(), cam: z.boolean().optional(), screen: z.boolean().optional() }),
  z.object({ action: z.literal("signal"), to: z.string().uuid(), data: z.record(z.unknown()) }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await currentUser();
  const a = await access(id, u);
  if ("res" in a) return a.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Bad request");
  const d = b.data;
  if (d.action !== "leave" && a.m.status !== "live") return fail("This meeting has ended.", 410);
  if (d.action === "join") {
    const now = await peers(id);
    if (!now.some((p) => p.userId === u!.id) && now.length >= MAX_PEOPLE) return fail(`This meeting is full (${MAX_PEOPLE} people).`, 409);
    await touchPeer(id, u!.id, { mic: true, cam: false, screen: false });
    if (Math.random() < 0.1) await pruneSignals();
    return json({ ok: true });
  }
  if (d.action === "leave") {
    await leaveMeeting(id, u!.id);
    return json({ ok: true });
  }
  if (d.action === "end") {
    if (!canRun(a.room, u)) return fail("Only the host can end the meeting.", 403);
    await endMeeting(a.m);
    return json({ ok: true });
  }
  if (d.action === "state") {
    await touchPeer(id, u!.id, { mic: d.mic, cam: d.cam, screen: d.screen });
    return json({ ok: true });
  }
  // a signal for one other person in the meeting
  const body = JSON.stringify(d.data);
  if (body.length > 20_000) return fail("Signal too large.", 413);
  await append(`sig:${id}:${d.to}`, u!.id, body);
  return json({ ok: true });
}
