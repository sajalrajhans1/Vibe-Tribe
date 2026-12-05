import { revokeKey } from "@/lib/auth";
import { fail, json, sessionMember } from "@/lib/http";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const m = await sessionMember();
  if ("res" in m) return m.res;
  const { id } = await ctx.params;
  return (await revokeKey(m.user.id, id)) ? json({ ok: true }) : fail("Key not found", 404);
}
