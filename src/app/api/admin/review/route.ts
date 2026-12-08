import { z } from "zod";
import { approve, removeFromCity, sendBack } from "@/lib/drafts";
import { FIX_PARTS } from "@/lib/types";
import { fail, json, sessionMember } from "@/lib/http";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), roomId: z.string(), cell: z.tuple([z.number().int(), z.number().int()]).optional() }),
  z.object({ action: z.literal("sendBack"), roomId: z.string(), note: z.string().max(1000), fix: z.array(z.enum(FIX_PARTS)).max(4).optional() }),
  z.object({ action: z.literal("remove"), roomId: z.string(), note: z.string().max(1000).optional() }),
]);

/** Admin: approve a draft onto an open cell (it becomes what visitors see), or send it back with a note. */
export async function POST(req: Request) {
  const m = await sessionMember({ admin: true });
  if ("res" in m) return m.res;
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Bad request");
  const d = b.data;
  const out = d.action === "approve" ? await approve(d.roomId, d.cell) : d.action === "remove" ? await removeFromCity(d.roomId, d.note) : await sendBack(d.roomId, d.note, d.fix);
  return "error" in out ? fail(out.error, 422) : json({ ok: true, slug: out.room.slug, status: out.room.status, cell: [out.room.gx, out.room.gy] });
}
