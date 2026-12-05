import { z } from "zod";
import { approve, sendBack } from "@/lib/drafts";
import { fail, json, sessionMember } from "@/lib/http";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), roomId: z.string(), cell: z.tuple([z.number().int(), z.number().int()]).optional() }),
  z.object({ action: z.literal("sendBack"), roomId: z.string(), note: z.string().max(1000) }),
]);

/** Admin: approve a draft onto an open cell (it becomes what visitors see), or send it back with a note. */
export async function POST(req: Request) {
  const m = await sessionMember({ admin: true });
  if ("res" in m) return m.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Bad request");
  const out = b.data.action === "approve" ? await approve(b.data.roomId, b.data.cell) : await sendBack(b.data.roomId, b.data.note);
  return "error" in out ? fail(out.error, 422) : json({ ok: true, slug: out.room.slug, status: out.room.status, cell: [out.room.gx, out.room.gy] });
}
