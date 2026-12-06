import { z } from "zod";
import { checkPassword, startSession, userByEmail, leaveJudgeWorld } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { sendVerification } from "@/lib/verify";

const Body = z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(200) });

// v15: sign back in with the email and password chosen when joining.
export async function POST(req: Request) {
  await leaveJudgeWorld();
  const b = Body.safeParse(await req.json().catch(() => ({})));
  if (!b.success) return fail("Enter your email and password.");
  const u = await userByEmail(b.data.email);
  // the same answer for an unknown email and a wrong password
  if (!u || !checkPassword(u, b.data.password)) return fail("That email and password don't match.", 401);
  await startSession(u.id);
  // v16.3: an account that never confirmed its email does that first (a fresh code, unless one went out moments ago)
  if (u.emailVerified === false) {
    const s = await sendVerification(u);
    return json({ verify: true, email: u.email, ...(s.ok && s.devCode && { devCode: s.devCode }) });
  }
  return json({ user: { name: u.name, role: u.role } });
}
