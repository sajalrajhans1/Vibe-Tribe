import { draftView, submitDraft } from "@/lib/drafts";
import { bearerMember, fail, json } from "@/lib/http";

export async function POST(req: Request) {
  const m = await bearerMember(req);
  if ("res" in m) return m.res;
  const out = await submitDraft(m.user);
  return "error" in out ? fail(out.error, 422) : json(draftView(out.room));
}
