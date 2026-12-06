import { z } from "zod";
import { createUser, hashPassword, saveUser, startSession, userByEmail } from "@/lib/auth";
import { fail, json } from "@/lib/http";

const Body = z.object({ name: z.string().trim().min(1).max(80), email: z.string().trim().email().max(200), password: z.string().min(8).max(200).optional() });

// Step 1 of /join: a simulated membership (name + email). A taken email signs in with an access code instead.
export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => ({})));
  if (!b.success) return fail(b.error.issues.some((i) => i.path[0] === "password") ? "Pick a password of at least 8 characters." : "Enter your name and a valid email.");
  if (await userByEmail(b.data.email)) return fail("That email already has an account. Sign in instead.", 409);
  const u = await createUser(b.data.name, b.data.email);
  if (b.data.password) await saveUser({ ...u, passwordHash: hashPassword(b.data.password) });
  await startSession(u.id);
  return json({ user: { name: u.name, email: u.email, role: u.role, listingPaid: false } });
}
