// Accounts, sessions and API keys (docs/world-v2-plan.md 11.1).
// Session: an HttpOnly `vt_uid` cookie holding `uid.hmac`. API keys: `vt_` + 32 base62 chars, stored as sha256.
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { DEMO_COOKIE, JUDGE_KEY, all, get, namespace, put } from "./store";

export type User = {
  id: string;
  email: string;
  name: string;
  role: "member" | "admin";
  listingPaidAt: string | null;
  createdAt: string;
  // v14: how the account was made. Access codes are shared (judges, admins), so a code may only open an account
  // that was itself made with a code; accounts from /join (and older ones without this field from /join) stay theirs.
  via?: "join" | "code";
  // v14: the simulated $10 listing payment (test mode: no card is ever collected, nothing is charged)
  payment?: Receipt;
  // v15 community: a free account signs back in with a password (scrypt); a badge emblem; a short bio; presence
  passwordHash?: string;
  avatar?: string;
  bio?: string;
  lastSeenAt?: string;
  // v16 profile (X-style): a banner (preset name or /api/img/ URL), a headline, links and a location
  banner?: string;
  headline?: string;
  links?: { label: string; url: string }[];
  location?: string;
  /** v16: meeting reminders this person turned on, by project slug */
  bells?: string[];
  // v18: a member can have several projects; the wizard, MCP and API work on this one
  activeRoom?: string;
  /** v16.3: false until the emailed code is typed (lib/verify.ts); older accounts and access-code accounts have none */
  emailVerified?: boolean;
  verify?: { hash: string; expires: number; tries: number; sentAt: number };
};
export type Receipt = { id: string; amount: number; currency: "USD"; item: string; method: string; at: string; testMode: true };
export type ApiKey = { id: string; userId: string; prefix: string; sha256: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null };

const COOKIE = "vt_uid";
// Production without SESSION_SECRET gets a random per-process secret (sessions end on restart), never a known one.
const fallback = process.env.NODE_ENV === "production" ? randomBytes(32).toString("hex") : "vibe-tribe-local-dev-secret";
if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) console.warn("SESSION_SECRET is not set: sessions will not survive a restart.");
const secret = () => process.env.SESSION_SECRET || fallback;
const sign = (uid: string) => createHmac("sha256", secret()).update(uid).digest("base64url").slice(0, 32);

export const normEmail = (e: string) => e.trim().toLowerCase();

export async function userByEmail(email: string) {
  const e = normEmail(email);
  return (await all<User>("users")).find((u) => u.email === e) ?? null;
}

export async function createUser(name: string, email: string, role: User["role"] = "member", via: User["via"] = "join"): Promise<User> {
  const u: User = { id: randomUUID(), email: normEmail(email), name: name.trim().slice(0, 80), role, listingPaidAt: null, createdAt: new Date().toISOString(), via };
  return put("users", u);
}

// ---------- passwords (v15) ----------
export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
}
export function checkPassword(u: User, pw: string) {
  const [kind, salt, hex] = (u.passwordHash ?? "").split(":");
  if (kind !== "scrypt" || !salt || !hex) return false;
  const got = scryptSync(pw, salt, 32), want = Buffer.from(hex, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function saveUser(u: User) {
  return put("users", u);
}

export async function startSession(uid: string) {
  (await cookies()).set(COOKIE, `${uid}.${sign(uid)}`, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60,
  });
}

export async function endSession() {
  const c = await cookies();
  c.delete(COOKIE);
  c.delete(DEMO_COOKIE);
}

/** v18: step into the judges' city (see store.ts); every later read and write in this request goes there too. */
export async function enterJudgeWorld() {
  (await cookies()).set(DEMO_COOKIE, "1", {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 60,
  });
}
/** v18: any ordinary sign-in happens in the public city. */
export async function leaveJudgeWorld() {
  const c = await cookies();
  if (c.get(DEMO_COOKIE)) c.delete(DEMO_COOKIE);
}

/** The signed-in member, from the session cookie. An account whose email isn't confirmed yet counts as a guest. */
export async function currentUser(): Promise<User | null> {
  const u = await pendingUser();
  return u && u.emailVerified === false ? null : u;
}

/** The session's account even before its email is confirmed (only for the verification step). */
export async function pendingUser(): Promise<User | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  const uid = raw.slice(0, i), mac = raw.slice(i + 1);
  const want = sign(uid);
  if (mac.length !== want.length || !timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  return get<User>("users", uid);
}

// ---------- API keys ----------
const B62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Makes a key and returns its full text once; only the hash is stored. */
export async function createKey(userId: string) {
  let body = "";
  do body = Array.from(randomBytes(32), (b) => B62[b % 62]).join("");
  while (body.startsWith("J0"));
  // v18.4: a key made in the judges' city is marked so an agent's calls land there too (see namespace())
  const token = (await namespace()) === "demo:" ? JUDGE_KEY + body.slice(2) : "vt_" + body;
  const k: ApiKey = { id: randomUUID(), userId, prefix: token.slice(0, 7), sha256: sha(token), createdAt: new Date().toISOString(), lastUsedAt: null, revokedAt: null };
  await put("apikeys", k);
  return { key: k, token };
}

export async function listKeys(userId: string) {
  return (await all<ApiKey>("apikeys")).filter((k) => k.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function revokeKey(userId: string, id: string) {
  const k = await get<ApiKey>("apikeys", id);
  if (!k || k.userId !== userId) return false;
  k.revokedAt = new Date().toISOString();
  await put("apikeys", k);
  return true;
}

/** The member behind `Authorization: Bearer vt_…`, or null. */
export async function userFromBearer(req: Request): Promise<User | null> {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(vt_[A-Za-z0-9]{32})\s*$/.exec(h);
  if (!m) return null;
  const hash = sha(m[1]);
  const k = (await all<ApiKey>("apikeys")).find((x) => x.sha256 === hash && !x.revokedAt);
  if (!k) return null;
  k.lastUsedAt = new Date().toISOString();
  await put("apikeys", k);
  return get<User>("users", k.userId);
}

/** Access codes for judges and admins come from the environment (shared in the submission note). */
export function codeRole(code: string): User["role"] | null {
  const c = code.trim();
  const admin = process.env.VT_ADMIN_CODE || (process.env.NODE_ENV !== "production" ? "admin-local" : "");
  const member = process.env.VT_MEMBER_CODE || (process.env.NODE_ENV !== "production" ? "member-local" : "");
  if (admin && c === admin) return "admin";
  if (member && c === member) return "member";
  return null;
}
