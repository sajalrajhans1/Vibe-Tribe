import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { append } from "@/lib/chat-store";
import { canRun, clanRoom, startMeeting } from "@/lib/community";
import { fail, json } from "@/lib/http";

const Body = z.object({ slug: z.string(), title: z.string().max(80).optional() });

/** v15: the company owner (or an admin) starts a meeting inside the clan; the clan chat gets a notice. */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return fail("Sign in first.", 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Bad request");
  const room = await clanRoom(b.data.slug);
  if (!room) return fail("That company isn't in the city.", 404);
  if (!canRun(room, u)) return fail("Only the company owner can host meetings here.", 403);
  const m = await startMeeting(room, u, b.data.title ?? "");
  await append(`clan:${room.slug}`, u.id, `📣 started a meeting: ${m.title}. Tap Join meeting to hop in.`);
  return json({ meeting: m }, 201);
}
