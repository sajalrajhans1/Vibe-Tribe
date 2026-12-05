import { saveUser } from "@/lib/auth";
import { json, sessionMember } from "@/lib/http";

// Step 2 of /join: "List your room — $10 one-time". Test mode: no card is ever collected.
export async function POST() {
  const m = await sessionMember();
  if ("res" in m) return m.res;
  m.user.listingPaidAt ??= new Date().toISOString();
  await saveUser(m.user);
  return json({ ok: true, listingPaidAt: m.user.listingPaidAt, testMode: true });
}
