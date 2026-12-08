// v16: the social layer on top of the community (lib/community.ts): project pages (co-owners, X-style banner, links,
// chat settings), threaded comments with their own votes, hearts on people, test-mode donations, scheduled
// meetings with RSVPs, and the reputation and level of every project and builder.
import { randomUUID } from "crypto";
import sharp from "sharp";
import { all, get, put, putImage, remove } from "./store";
import type { User } from "./auth";
import { clanMembers, friendships, isOnline, meetings, type Meeting } from "./community";
import { listRooms } from "./rooms";
import { avatarUrl, bannerUrl } from "./avatars";
import { removeFlatBackground } from "./flatbg";
import type { Room } from "./types";

export { PRESET_AVATARS, PRESET_BANNERS, avatarUrl, bannerUrl } from "./avatars";

/** Stores an uploaded picture (data URL) as WebP and returns its URL. */
export async function saveUpload(dataUrl: string, kind: "avatar" | "banner" | "logo") {
  const m = /^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new Error("Upload a PNG, JPG, WebP or GIF image.");
  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 6 * 1024 * 1024) throw new Error("That picture is over 6 MB.");
  const img = sharp(kind === "logo" ? await removeFlatBackground(await sharp(buf, { animated: false }).rotate().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).png().toBuffer()) : buf, { animated: false }).rotate();
  // v18: a project logo keeps its whole shape and its transparency (it sits on the building's rooftop sign)
  const out = kind === "avatar"
    ? await img.resize(256, 256, { fit: "cover" }).webp({ quality: 80 }).toBuffer()
    : kind === "logo"
      ? await img.trim({ threshold: 1 }).resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90, alphaQuality: 100 }).toBuffer()
      : await img.resize(1200, 400, { fit: "cover" }).webp({ quality: 74 }).toBuffer();
  const id = `${randomUUID()}-${kind === "avatar" ? 480 : 960}`;
  await putImage(id, "image/webp", out);
  return `/api/img/${id}`;
}

// ---------- project pages ----------
/** A project's cover: what its owners picked, else its landing-page screenshot, else its billboard art, else a preset. */
export function projectBanner(slug: string, picked: string | undefined, p: { shot?: string; billboard?: string } | undefined) {
  if (picked) return bannerUrl(slug, picked);
  return p?.shot ?? p?.billboard ?? bannerUrl(slug);
}
export type ChatTheme = "mint" | "ocean" | "violet" | "sunset" | "graphite";
export const CHAT_THEMES: ChatTheme[] = ["mint", "ocean", "violet", "sunset", "graphite"];
export type ProjectMeta = {
  id: string; // room id
  coOwners: string[];
  banner?: string;
  about?: string;
  links: { label: string; url: string }[];
  chat: { theme: ChatTheme; censor: boolean; blocked: string[] };
};
export async function projectMeta(room: Room): Promise<ProjectMeta> {
  const m = await get<ProjectMeta>("projectMeta", room.id);
  return { id: room.id, coOwners: [], links: [], ...m, chat: { theme: "mint", censor: true, blocked: [], ...m?.chat } };
}
export async function saveProjectMeta(m: ProjectMeta) {
  return put("projectMeta", m);
}
/** Owners run the project page: the owner, any co-owner, and admins. */
export async function isOwner(room: Room, u: User | null) {
  if (!u) return false;
  if (u.role === "admin" || room.ownerId === u.id) return true;
  return (await projectMeta(room)).coOwners.includes(u.id);
}
/** The projects a person owns or co-owns that stand in the city. */
export async function ownedProjects(u: User) {
  const [rooms, metas] = await Promise.all([listRooms(), all<ProjectMeta>("projectMeta")]);
  const co = new Set(metas.filter((m) => m.coOwners.includes(u.id)).map((m) => m.id));
  return rooms.filter((r) => r.live && r.gx !== null && (r.ownerId === u.id || co.has(r.id)));
}

// ---------- NSFW filter (chat settings) ----------
const BAD = /\b(f+u+c+k+\w*|s+h+i+t+\w*|b+i+t+c+h+\w*|c+u+n+t+\w*|d+i+c+k+\w*|a+s+s+h+o+l+e+\w*|p+o+r+n+\w*|n+s+f+w)\b/gi;
export const censor = (s: string) => s.replace(BAD, (w) => w[0] + "•".repeat(Math.max(1, w.length - 1)));

// ---------- votes on projects ----------
export async function projectVotes() {
  const list = await all<{ id: string; value: number }>("votes");
  const out = new Map<string, { up: number; down: number }>();
  for (const v of list) {
    const rid = v.id.slice(0, v.id.indexOf(":"));
    const t = out.get(rid) ?? { up: 0, down: 0 };
    if (v.value > 0) t.up++;
    else if (v.value < 0) t.down++;
    out.set(rid, t);
  }
  return out;
}

// ---------- comments (Reddit-style threads) ----------
export type Comment = { id: string; slug: string; parentId: string | null; userId: string; body: string; at: string; up: number; down: number; deleted?: boolean };
export async function comments(slug?: string) {
  const list = await all<Comment>("comments");
  return slug ? list.filter((c) => c.slug === slug) : list;
}
export async function addComment(slug: string, u: User, body: string, parentId: string | null) {
  if (parentId) {
    const p = await get<Comment>("comments", parentId);
    if (!p || p.slug !== slug) throw new Error("That comment is gone.");
  }
  const c: Comment = { id: randomUUID(), slug, parentId, userId: u.id, body: body.trim().slice(0, 2000), at: new Date().toISOString(), up: 0, down: 0 };
  await put("comments", c);
  return c;
}
export async function voteComment(id: string, u: User, value: 1 | -1 | 0) {
  const c = await get<Comment>("comments", id);
  if (!c) throw new Error("That comment is gone.");
  const vid = `${id}:${u.id}`;
  const prev = (await get<{ id: string; value: number }>("commentVotes", vid))?.value ?? 0;
  if (prev > 0) c.up--;
  if (prev < 0) c.down--;
  if (value > 0) c.up++;
  if (value < 0) c.down++;
  await put("commentVotes", { id: vid, value });
  await put("comments", c);
  return c;
}
export async function myCommentVotes(u: User | null, ids: string[]) {
  if (!u) return {};
  const set = new Set(ids.map((i) => `${i}:${u.id}`));
  const out: Record<string, number> = {};
  for (const v of await all<{ id: string; value: number }>("commentVotes")) if (set.has(v.id)) out[v.id.slice(0, 36)] = v.value;
  return out;
}

// ---------- hearts on people ----------
export async function hearts() {
  return all<{ id: string; from: string; to: string; at: string }>("hearts");
}
export async function toggleHeart(from: User, to: string) {
  const id = `${from.id}:${to}`;
  if (await get("hearts", id)) {
    await remove("hearts", id);
    return false;
  }
  await put("hearts", { id, from: from.id, to, at: new Date().toISOString() });
  return true;
}

// ---------- donations (test mode: nothing is charged) ----------
export type Donation = { id: string; slug: string; userId: string | null; name: string; amount: number; message: string; at: string; testMode: true };
export async function donations(slug?: string) {
  const list = await all<Donation>("donations");
  return slug ? list.filter((d) => d.slug === slug) : list;
}
export async function donate(slug: string, u: User | null, amount: number, message: string) {
  const d: Donation = { id: randomUUID(), slug, userId: u?.id ?? null, name: u?.name ?? "A guest", amount: Math.round(amount * 100) / 100, message: message.trim().slice(0, 200), at: new Date().toISOString(), testMode: true };
  await put("donations", d);
  return d;
}

// ---------- scheduled meetings ----------
export type Scheduled = Meeting & { startsAt?: string; minutes?: number; agenda?: string; rsvps?: string[]; notifiedAt?: string };
export async function scheduleMeeting(room: Room, u: User, m: { title: string; agenda: string; startsAt: string; minutes: number }) {
  const s: Scheduled = {
    id: randomUUID(), slug: room.slug, hostId: u.id, title: m.title.trim().slice(0, 80), agenda: m.agenda.trim().slice(0, 600),
    startsAt: m.startsAt, minutes: m.minutes, rsvps: [u.id], status: "scheduled", startedAt: m.startsAt, endedAt: null,
  };
  await put("meetings", s);
  return s;
}

// ---------- reputation ----------
// Project reputation (0-1000), shown with how it was worked out:
//   100 (every project starts here)
//   + 8 per upvote, - 10 per downvote (downvotes weigh a little more, so a pile-on can't be gamed upward)
//   + 3 per community member, + 6 per member active in the last 7 days
//   + 1 per comment (up to 60), + 1 per $5 donated (up to 50)
// Builder reputation (0-1000):
//   50 (every builder starts here) + 5 per friend + 4 per heart on their profile
//   + 25% of the reputation of each project they own (so one great project counts most)
// Levels: Level 2 = builder reputation >= 300 with a project of reputation >= 200 that has 5+ active members;
//         Level 1 = a project in the city, or reputation >= 120; New = everyone else (joined in the last 14 days or no
//         activity yet).
export const REP_RULES = {
  project: [
    { label: "Starting score", value: "100" }, { label: "Each upvote", value: "+8" }, { label: "Each downvote", value: "−10" },
    { label: "Each community member", value: "+3" }, { label: "Each member active this week", value: "+6" },
    { label: "Each comment (up to 60)", value: "+1" }, { label: "Each $5 donated (up to 50)", value: "+1" },
  ],
  builder: [
    { label: "Starting score", value: "50" }, { label: "Each friend", value: "+5" }, { label: "Each heart on your profile", value: "+4" },
    { label: "Each project you own", value: "+25% of its score" },
  ],
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export type ProjectStats = { up: number; down: number; members: number; active: number; comments: number; donated: number; rep: number };
export type BuilderStats = { friends: number; hearts: number; projects: number; rep: number; level: 0 | 1 | 2; levelName: string };

/** Everything needed to score every project and builder, read once. */
export async function scoreboard() {
  const [rooms, votes, members, cs, ds, users, fs, hs] = await Promise.all([
    listRooms(), projectVotes(), clanMembers(), comments(), donations(), all<User>("users"), all<{ id: string; a: string; b: string; status: string }>("friends"), hearts(),
  ]);
  const weekAgo = Date.now() - 7 * 86400_000;
  const activeIds = new Set(users.filter((u) => u.lastSeenAt && Date.parse(u.lastSeenAt) > weekAgo).map((u) => u.id));
  const projects = new Map<string, ProjectStats>();
  for (const r of rooms) {
    if (!r.live || r.gx === null) continue;
    const v = votes.get(r.id) ?? { up: Math.max(0, r.votes), down: 0 };
    // seeded brands carry votes from before per-person votes existed: count the rest as upvotes
    const up = Math.max(v.up, v.up + (r.votes - (v.up - v.down)));
    const mem = members.filter((m) => m.slug === r.slug);
    const active = mem.filter((m) => activeIds.has(m.userId)).length;
    const com = cs.filter((c) => c.slug === r.slug && !c.deleted).length;
    const donated = ds.filter((d) => d.slug === r.slug).reduce((a, d) => a + d.amount, 0);
    const rep = clamp(Math.round(100 + 8 * up - 10 * v.down + 3 * mem.length + 6 * active + Math.min(60, com) + Math.min(50, Math.floor(donated / 5))), 0, 1000);
    projects.set(r.slug, { up, down: v.down, members: mem.length, active, comments: com, donated, rep });
  }
  const metas = await all<ProjectMeta>("projectMeta");
  const coOf = new Map(metas.map((m) => [m.id, m.coOwners]));
  const builders = new Map<string, BuilderStats>();
  for (const u of users) {
    const own = rooms.filter((r) => r.live && r.gx !== null && (r.ownerId === u.id || coOf.get(r.id)?.includes(u.id)));
    const friends = fs.filter((f) => f.status === "accepted" && (f.a === u.id || f.b === u.id)).length;
    const heartCount = hs.filter((h) => h.to === u.id).length;
    const ownRep = own.map((r) => projects.get(r.slug)?.rep ?? 100);
    const rep = clamp(Math.round(50 + 5 * friends + 4 * heartCount + 0.25 * ownRep.reduce((a, b) => a + b, 0)), 0, 1000);
    const strong = own.some((r) => (projects.get(r.slug)?.rep ?? 0) >= 200 && (projects.get(r.slug)?.active ?? 0) >= 5);
    // v16.9: levels are earned (votes, hearts, friends, an active community), never given for listing a project
    const level: 0 | 1 | 2 = rep >= 300 && strong ? 2 : rep >= 150 ? 1 : 0;
    builders.set(u.id, { friends, hearts: heartCount, projects: own.length, rep, level, levelName: level === 2 ? "Level 2" : level === 1 ? "Level 1" : "New builder" });
  }
  return { projects, builders, users, rooms };
}

/** A builder card: what anyone may see (never an email). */
export function builderCard(u: User, s: BuilderStats | undefined, extra: { owns?: string[] } = {}) {
  return {
    id: u.id, name: u.name, avatar: avatarUrl(u), banner: bannerUrl(u.id, u.banner), headline: u.headline ?? "", bio: u.bio ?? "",
    links: u.links ?? [], location: u.location ?? "", online: isOnline(u), admin: u.role === "admin", joinedAt: u.createdAt,
    rep: s?.rep ?? 50, level: s?.level ?? 0, levelName: s?.levelName ?? "New builder", friends: s?.friends ?? 0, hearts: s?.hearts ?? 0,
    projects: extra.owns ?? [],
  };
}
export type BuilderCard = ReturnType<typeof builderCard>;

export { friendships, meetings };
