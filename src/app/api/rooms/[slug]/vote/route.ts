import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { towerLevels } from "@/lib/iso";
import { roomBySlug, saveRoom } from "@/lib/rooms";
import { get, put } from "@/lib/store";

type Vote = { id: string; value: number };

/** The signed-in member's vote on this room (0 if none). */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const u = await currentUser();
  const r = await roomBySlug((await ctx.params).slug);
  if (!u || !r) return json({ mine: 0 });
  return json({ mine: (await get<Vote>("votes", `${r.id}:${u.id}`))?.value ?? 0 });
}

/** One vote per member, changeable: { value: 1 | -1 | 0 }. Net votes set the size: every 10 makes the building 6% bigger. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const u = await currentUser();
  if (!u) return fail("Join Vibe Tribe to vote", 401);
  const b = z.object({ value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }).safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("value must be 1, -1 or 0");
  const r = await roomBySlug((await ctx.params).slug);
  if (!r?.live) return fail("Room not found", 404);
  if (r.ownerId && r.ownerId === u.id) return fail("You can't vote for your own room. Share its link so others can!", 403);
  const id = `${r.id}:${u.id}`;
  const prev = (await get<Vote>("votes", id))?.value ?? 0;
  const before = towerLevels(r.votes);
  r.votes += b.data.value - prev;
  await put("votes", { id, value: b.data.value });
  await saveRoom(r);
  const levels = towerLevels(r.votes);
  return json({ votes: r.votes, levels, changed: levels !== before, mine: b.data.value });
}
