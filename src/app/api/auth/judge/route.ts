import { createHash, timingSafeEqual } from "crypto";
import { z } from "zod";
import { enterJudgeWorld, startSession } from "@/lib/auth";
import { JUDGE_ID, ensureJudgeWorld } from "@/lib/demo";
import { fail, json } from "@/lib/http";

const Body = z.object({ password: z.string().min(1).max(200) });
const digest = (s: string) => createHash("sha256").update(s).digest();
// a gentle brake on guessing: a few tries a minute per address
const tries = new Map<string, number[]>();

/** v18: judges sign in with the shared judge password (VT_JUDGE_PASSWORD) and land in the judges' city. */
export async function POST(req: Request) {
  const want = process.env.VT_JUDGE_PASSWORD ?? "";
  if (!want) return fail("Judge sign in isn't open yet.", 503);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now(), recent = (tries.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 8) return fail("Too many tries. Wait a minute and try again.", 429);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success || !timingSafeEqual(digest(b.data.password.trim()), digest(want))) {
    tries.set(ip, [...recent, now]);
    return fail("That judge password isn't right.", 401);
  }
  await enterJudgeWorld();
  await ensureJudgeWorld();
  await startSession(JUDGE_ID);
  return json({ ok: true });
}
