import { brief, myRoom } from "@/lib/drafts";
import { bearerMember, json, origin } from "@/lib/http";

export async function GET(req: Request) {
  const m = await bearerMember(req);
  if ("res" in m) return m.res;
  return json(brief(origin(req), m.user, await myRoom(m.user)));
}
