import { z } from "zod";
import { createUser, hashPassword, saveUser, startSession, userByEmail, leaveJudgeWorld } from "@/lib/auth";
import { fail, json } from "@/lib/http";
import { emailProblem, sendVerification } from "@/lib/verify";

const Body = z.object({ name: z.string().trim().min(1).max(80), email: z.string().trim().email().max(200), password: z.string().min(8).max(200) });

// Create a free account (name, email, password). v16.3: the email must be able to receive mail, and the account stays
// a guest until the 6-digit code we email is typed in (POST /api/auth/verify).
export async function POST(req: Request) {
  await leaveJudgeWorld();
  const b = Body.safeParse(await req.json().catch(() => ({})));
  if (!b.success) return fail(b.error.issues.some((i) => i.path[0] === "password") ? "Pick a password of at least 8 characters." : "Enter your name and a valid email.");
  const problem = await emailProblem(b.data.email);
  if (problem) return fail(problem);
  const had = await userByEmail(b.data.email);
  // an unconfirmed account can't do anything yet, so whoever can open the inbox may start it over
  if (had && had.emailVerified !== false) return fail("That email already has an account. Sign in instead.", 409);
  const u = had ? { ...had, name: b.data.name.trim().slice(0, 80) } : await createUser(b.data.name, b.data.email);
  u.emailVerified = false;
  u.passwordHash = hashPassword(b.data.password);
  delete u.verify;
  await saveUser(u);
  const sent = await sendVerification(u);
  if (!sent.ok) return fail(sent.error, sent.status);
  await startSession(u.id);
  return json({ verify: true, email: u.email, ...(sent.devCode && { devCode: sent.devCode }) });
}
