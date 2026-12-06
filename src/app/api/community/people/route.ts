import { currentUser } from "@/lib/auth";
import { people, person } from "@/lib/community";
import { fail, json } from "@/lib/http";

/** v15: find people by name to add as friends (names and badges only, never emails). */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return fail("Make a free account first.", 401);
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().toLowerCase();
  if (q.length < 2) return json({ people: [] });
  const found = (await people()).filter((x) => x.id !== u.id && x.name.toLowerCase().includes(q)).slice(0, 20).map(person);
  return json({ people: found });
}
