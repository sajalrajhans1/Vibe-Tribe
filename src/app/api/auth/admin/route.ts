import { createHash, timingSafeEqual } from "crypto";
import { z } from "zod";
import { codeRole, createUser, leaveJudgeWorld, saveUser, startSession, userByEmail } from "@/lib/auth";
import { fail, json } from "@/lib/http";

// v18.6: one shared admin sign-in that any admin can use: the admin email (VT_ADMIN_EMAIL, default admin@vibetribe.app)
// and the admin access code (VT_ADMIN_CODE) as its password. It opens the back office.
const ADMIN_EMAIL = () => (process.env.VT_ADMIN_EMAIL || "admin@vibetribe.app").toLowerCase();

const Body = z.object({ email: z.string().trim().max(200), password: z.string().min(1).max(200), stay: z.boolean().optional() });
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const tries = new Map<string, number[]>();

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now(), recent = (tries.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 8) return fail("Too many tries. Wait a minute and try again.", 429);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail("Enter the admin email and password.");
  if (!b.data.stay) await leaveJudgeWorld();
  const okEmail = same(b.data.email.toLowerCase(), ADMIN_EMAIL());
  const okPass = codeRole(b.data.password) === "admin";
  if (!okEmail || !okPass) {
    tries.set(ip, [...recent, now]);
    return fail("That admin email or password isn't right.", 401);
  }
  let u = await userByEmail(ADMIN_EMAIL());
  if (!u) u = await createUser("Admin", ADMIN_EMAIL(), "admin", "code");
  u.role = "admin";
  u.listingPaidAt ??= new Date().toISOString();
  await saveUser(u);
  await startSession(u.id);
  return json({ user: { name: u.name, email: u.email, role: u.role } });
}
