import { z } from "zod";
import { pendingUser } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { checkVerification, sendVerification } from "@/lib/verify";

const Body = z.union([z.object({ resend: z.literal(true) }), z.object({ code: z.string().trim().min(4).max(12) })]);

// v16.3: confirm the email of the account just made (or signed into) with the 6-digit code, or ask for a new code.
export async function POST(req: Request) {
  const u = await pendingUser();
  if (!u) return fail("Sign in first.", 401);
  if (u.emailVerified !== false) return json({ ok: true, verified: true });
  const b = Body.safeParse(await req.json().catch(() => ({})));
  if (!b.success) return fail("Enter the 6-digit code from the email.");
  if ("resend" in b.data) {
    const s = await sendVerification(u);
    if (!s.ok) return fail(s.error, s.status);
    return json({ ok: true, sent: true, ...(s.devCode && { devCode: s.devCode }) });
  }
  const err = await checkVerification(u, b.data.code);
  if (err) return fail(err, 400);
  return json({ ok: true, verified: true });
}
