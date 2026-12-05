import { draftView, myRoom, ProfileInput, submitDraft, touchDraft } from "@/lib/drafts";
import { fail, json, sessionMember } from "@/lib/http";

// The dashboard's own endpoint (session cookie). Form edits never tick one of the four routes.
export async function GET() {
  const m = await sessionMember();
  if ("res" in m) return m.res;
  const r = await myRoom(m.user);
  return json(r ? draftView(r) : { draft: null });
}

export async function PUT(req: Request) {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const p = ProfileInput.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("Some fields are invalid.", 422, { issues: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) });
  return json(draftView(await touchDraft(m.user, "web", { profile: p.data })));
}

/** Submit for review. */
export async function POST() {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const out = await submitDraft(m.user);
  return "error" in out ? fail(out.error, 422) : json(draftView(out.room));
}
