import { randomBytes } from "node:crypto";
import { saveUser, type Receipt } from "@/lib/auth";
import { json, sessionMember } from "@/lib/http";

const LISTING = { amount: 1000, currency: "USD" as const, item: "Vibe Tribe room listing (one-time)" };

// Step 2 of /join: "List your room — $10 one-time". A simulated checkout: no card is collected or charged; it records
// a receipt once (paying again returns the same receipt) and unlocks the API key, the brief, uploads and the draft.
export async function POST() {
  const m = await sessionMember();
  if ("res" in m) return m.res;
  const u = m.user;
  if (!u.payment) {
    const at = u.listingPaidAt ?? new Date().toISOString();
    const id = `VT-${at.slice(2, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
    u.payment = { id, ...LISTING, method: "Test card •••• 4242", at, testMode: true } satisfies Receipt;
    u.listingPaidAt = at;
    await saveUser(u);
  }
  return json({ ok: true, listingPaidAt: u.listingPaidAt, receipt: u.payment, testMode: true });
}
