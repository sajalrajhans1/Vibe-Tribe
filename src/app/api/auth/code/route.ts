import { z } from "zod";
import { codeRole, createUser, saveUser, startSession, userByEmail, leaveJudgeWorld } from "@/lib/auth";
import { fail, json } from "@/lib/http";

const Body = z.object({ email: z.string().trim().email(), code: z.string().trim().min(1).max(100), name: z.string().trim().max(80).optional(), stay: z.boolean().optional() });

// Sign in with email + access code. The member and admin codes come from the environment (VT_MEMBER_CODE, VT_ADMIN_CODE).
// v18: the back office's own sign-in passes stay: true, so an admin signing in from a judge's browser reviews the
// judges' city (where the judge account's projects are) instead of being moved to the public one.
export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => ({})));
  if (!(b.success && b.data.stay)) await leaveJudgeWorld();
  if (!b.success) return fail("Enter your email and access code.");
  const role = codeRole(b.data.code);
  if (!role) return fail("That access code is not valid.", 401);
  let u = await userByEmail(b.data.email);
  // a shared code never opens someone else's account: not one made through /join, and the member code never an admin's
  if (u && (u.via === "join" || (u.role === "admin" && role !== "admin")))
    return fail("That email already belongs to another account. Use a different email with your access code.", 409);
  if (!u) u = await createUser(b.data.name || b.data.email.split("@")[0], b.data.email, role, "code");
  if (role === "admin" && u.role !== "admin") u.role = "admin";
  // judges with a code get a listed membership straight away
  u.listingPaidAt ??= new Date().toISOString();
  await saveUser(u);
  await startSession(u.id);
  return json({ user: { name: u.name, email: u.email, role: u.role } });
}
