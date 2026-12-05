// Small helpers shared by the API routes.
import { NextResponse } from "next/server";
import { currentUser, userFromBearer, type User } from "./auth";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "cache-control": "no-store" } });
export const fail = (error: string, status = 400, extra?: Record<string, unknown>) => json({ error, ...extra }, status);

export const origin = (req: Request) => {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") || host.startsWith("192.168.") ? "http" : "https");
  return `${proto}://${host}`;
};

export const HOW_TO_KEY = "Create an API key on your dashboard (/dashboard → API key) and send it as `Authorization: Bearer vt_…`.";

/** A member from the Bearer key, for /api/v1 and /api/mcp. */
export async function bearerMember(req: Request): Promise<{ user: User } | { res: NextResponse }> {
  const user = await userFromBearer(req);
  if (!user) return { res: fail(`Missing or invalid API key. ${HOW_TO_KEY}`, 401) };
  if (!user.listingPaidAt) return { res: fail("List your room first: finish step 2 on /join ($10, test mode).", 402) };
  return { user };
}

/** A member from the session cookie, for the website's own routes. */
export async function sessionMember(opts: { paid?: boolean; admin?: boolean } = {}): Promise<{ user: User } | { res: NextResponse }> {
  const user = await currentUser();
  if (!user) return { res: fail("Sign in first (/join or /login).", 401) };
  if (opts.admin && user.role !== "admin") return { res: fail("Admins only.", 403) };
  if (opts.paid && !user.listingPaidAt && user.role !== "admin") return { res: fail("List your room first: finish step 2 on /join.", 402) };
  return { user };
}
