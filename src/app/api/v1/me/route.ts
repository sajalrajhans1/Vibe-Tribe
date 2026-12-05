import { draftView, myRoom } from "@/lib/drafts";
import { bearerMember, json } from "@/lib/http";

export async function GET(req: Request) {
  const m = await bearerMember(req);
  if ("res" in m) return m.res;
  const r = await myRoom(m.user);
  return json({ member: { name: m.user.name, email: m.user.email }, room: r && draftView(r) });
}
