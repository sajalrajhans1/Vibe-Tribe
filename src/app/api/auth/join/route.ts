import { z } from "zod";
import { createUser, startSession, userByEmail } from "@/lib/auth";
import { fail, json } from "@/lib/http";

const Body = z.object({ name: z.string().trim().min(1).max(80), email: z.string().trim().email().max(200) });

// Step 1 of /join: a simulated membership (name + email). A taken email signs in with an access code instead.
export async function POST(req: Request) {
  const b = Body.safeParse(await req.json().catch(() => ({})));
  if (!b.success) return fail("Enter your name and a valid email.");
  if (await userByEmail(b.data.email)) return fail("That email already has an account. Open Vibe Tribe in the browser you joined with, or join with a different email.", 409);
  const u = await createUser(b.data.name, b.data.email);
  await startSession(u.id);
  return json({ user: { name: u.name, email: u.email, role: u.role, listingPaid: false } });
}
