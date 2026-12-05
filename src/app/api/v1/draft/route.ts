import { draftView, myRoom, ProfileInput, touchDraft } from "@/lib/drafts";
import { bearerMember, fail, json } from "@/lib/http";

export async function GET(req: Request) {
  const m = await bearerMember(req);
  if ("res" in m) return m.res;
  const r = await myRoom(m.user);
  return json(r ? draftView(r) : { draft: null });
}

/** Creates or updates the private draft (source: api). Body: profile fields, or { profile: {...} }. */
export async function PUT(req: Request) {
  const m = await bearerMember(req);
  if ("res" in m) return m.res;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Send a JSON body with your profile fields.");
  const p = ProfileInput.safeParse((body as { profile?: unknown }).profile ?? body);
  if (!p.success) return fail("Some profile fields are invalid.", 422, { issues: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) });
  const r = await touchDraft(m.user, "api", { profile: p.data });
  return json(draftView(r));
}
