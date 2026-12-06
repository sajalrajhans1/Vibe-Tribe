import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { append, read, removeMessage } from "@/lib/chat-store";
import { canPost, canRead, people, person, tooFast } from "@/lib/community";
import { fail, json } from "@/lib/http";

const CHANNEL = /^(global|clan:[a-z0-9-]{1,60}|dm:[0-9a-f-]{36}:[0-9a-f-]{36})$/;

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
      return { seq: m.seq, id: m.id, body: m.body, at: m.at, user: who ? person(who) : { id: m.userId, name: "Someone", avatar: "star", online: false, admin: false, bio: "" } };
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
  const m = await append(b.data.channel, u.id, b.data.body);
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
