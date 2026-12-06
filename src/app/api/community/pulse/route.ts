import { currentUser, saveUser } from "@/lib/auth";
import { latest } from "@/lib/chat-store";
import { dmChannel, friendships, meetings, myClans, people } from "@/lib/community";
import { json } from "@/lib/http";

/**
 * v15: a light heartbeat every ~10 s while the city is open: marks you online and reports the newest message in each
 * channel you can see (for unread dots), friend requests waiting, friends online and live meetings in your clans.
 */
export async function GET() {
  const u = await currentUser();
  if (!u) return json({ latest: await latest(["global"]), requests: 0, friendsOnline: [], live: [] });
  if (!u.lastSeenAt || Date.now() - Date.parse(u.lastSeenAt) > 30_000) await saveUser({ ...u, lastSeenAt: new Date().toISOString() });
  const [clans, fs, users, ms] = await Promise.all([myClans(u), friendships(u.id), people(), meetings()]);
  const friends = fs.filter((f) => f.status === "accepted").map((f) => (f.a === u.id ? f.b : f.a));
  const channels = ["global", ...clans.map((c) => `clan:${c}`), ...friends.map((f) => dmChannel(u.id, f))];
  const online = new Set(users.filter((x) => x.lastSeenAt && Date.now() - Date.parse(x.lastSeenAt) < 75_000).map((x) => x.id));
  return json({
    latest: await latest(channels),
    requests: fs.filter((f) => f.status === "pending" && f.requestedBy !== u.id).length,
    friendsOnline: friends.filter((f) => online.has(f)),
    live: ms.filter((m) => m.status === "live" && clans.includes(m.slug)).map((m) => ({ id: m.id, slug: m.slug, title: m.title })),
  });
}
