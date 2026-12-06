import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { append, read, removeMessage } from "@/lib/chat-store";
import { canPost, canRead, people, person, tooFast } from "@/lib/community";
import { fail, json } from "@/lib/http";
import { roomBySlug } from "@/lib/rooms";
import { censor, projectMeta } from "@/lib/social";

const CHANNEL = /^(global|clan:[a-z0-9-]{1,60}|dm:[a-z0-9-]{3,40}:[a-z0-9-]{3,40})$/;

/** v15: read a channel: the newest messages, or everything after `after` (clients poll every few seconds). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const channel = url.searchParams.get("channel") ?? "";
  const after = Math.max(0, Number(url.searchParams.get("after")) || 0);
  if (!CHANNEL.test(channel)) return fail("Unknown channel");
  const u = await currentUser();
  if (!(await canRead(channel, u))) return fail(u ? "Join this clan to read its chat." : "Make a free account to read this chat.", u ? 403 : 401);
  const [msgs, users] = await Promise.all([read(channel, after), people()]);
  const byId = new Map(users.map((x) => [x.id, x]));
  return json({
    messages: msgs.map((m) => {
      const who = byId.get(m.userId);
      return { seq: m.seq, id: m.id, body: m.body, at: m.at, user: who ? person(who) : { id: m.userId, name: "Someone", avatar: "/ui/av-1.webp", headline: "", online: false, admin: false, bio: "" } };
    }),
    canPost: await canPost(channel, u),
  });
}

const Body = z.object({ channel: z.string().regex(CHANNEL), body: z.string().trim().min(1).max(500) });

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return fail("Make a free account to chat.", 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Messages are 1 to 500 characters.");
  if (!(await canPost(b.data.channel, u))) return fail(b.data.channel.startsWith("dm:") ? "You can message friends only." : "Join this clan to chat in it.", 403);
  if (tooFast(u.id)) return fail("Slow down a little.", 429);
  // v16: a project's chat settings: blocked members can't post, and the NSFW filter masks rude words
  let body = b.data.body;
  if (b.data.channel.startsWith("clan:")) {
    const room = await roomBySlug(b.data.channel.slice(5));
    if (room) {
      const meta = await projectMeta(room);
      if (meta.chat.blocked.includes(u.id)) return fail("This community has blocked you.", 403);
      if (meta.chat.censor) body = censor(body);
    }
  } else if (b.data.channel === "global") body = censor(body);
  const m = await append(b.data.channel, u.id, body);
  return json({ message: { seq: m.seq, id: m.id, body: m.body, at: m.at, user: person(u) } }, 201);
}

/** Admins remove a message (moderation). */
export async function DELETE(req: Request) {
  const u = await currentUser();
  if (u?.role !== "admin") return fail("Admins only.", 403);
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("Which message?");
  await removeMessage(id);
  return json({ ok: true });
}
