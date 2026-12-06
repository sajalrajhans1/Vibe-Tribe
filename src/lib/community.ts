// v15: the community layer. Every company in the city is a clan people can browse and join (open join); members talk
// in the clan chat, everyone talks in the global chat, friends talk one to one, and a company's owner (or an admin)
// hosts meetings inside the clan. Free accounts can do all of this; the $10 is only for listing a building.
import { randomUUID } from "crypto";
import { all, get, put, remove } from "./store";
import type { User } from "./auth";
import { listRooms } from "./rooms";
import { avatarUrl } from "./avatars";
import type { Room } from "./types";

export const AVATARS = [
  "rocket", "bolt", "crown", "leaf", "flame", "star", "gem", "planet",
  "anchor", "compass", "mountain", "gear", "coffee", "brush", "note", "controller",
] as const;
export type Avatar = (typeof AVATARS)[number];

export type ClanMember = { id: string; slug: string; userId: string; joinedAt: string };
export type Friendship = { id: string; a: string; b: string; requestedBy: string; status: "pending" | "accepted"; createdAt: string };
export type Meeting = { id: string; slug: string; hostId: string; title: string; status: "live" | "ended" | "scheduled"; startedAt: string; endedAt: string | null };
export type Peer = { id: string; meetingId: string; userId: string; joinedAt: string; lastSeen: string; mic: boolean; cam: boolean; screen: boolean };

const ONLINE_MS = 75_000;
const PEER_STALE_MS = 20_000;

// ---------- people ----------
export const avatarOf = (u: Pick<User, "id"> & { avatar?: string }) =>
  (AVATARS as readonly string[]).includes(u.avatar ?? "") ? (u.avatar as Avatar) : AVATARS[hash(u.id) % AVATARS.length];
function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}
export const isOnline = (u: { lastSeenAt?: string }) => !!u.lastSeenAt && Date.now() - Date.parse(u.lastSeenAt) < ONLINE_MS;

/** What anyone may see about a person: never their email. */
export const person = (u: User) => ({ id: u.id, name: u.name, avatar: avatarUrl(u), headline: u.headline ?? "", online: isOnline(u), admin: u.role === "admin", bio: u.bio ?? "" });
export type Person = ReturnType<typeof person>;

export async function people() {
  return all<User>("users");
}

// ---------- clans (the companies in the city) ----------
export async function clanRooms() {
  return (await listRooms()).filter((r) => r.live && r.gx !== null);
}
export async function clanRoom(slug: string) {
  return (await clanRooms()).find((r) => r.slug === slug) ?? null;
}
const memberId = (slug: string, uid: string) => `${slug}:${uid}`;

export async function clanMembers(slug?: string) {
  const list = await all<ClanMember>("clanMembers");
  return slug ? list.filter((m) => m.slug === slug) : list;
}
export async function isMember(slug: string, u: User | null, room?: Room | null) {
  if (!u) return false;
  if (room?.ownerId === u.id) return true;
  return !!(await get<ClanMember>("clanMembers", memberId(slug, u.id)));
}
/** The company owner runs the clan; admins can run any clan (the seeded brands have no owner account). */
export const canRun = (room: Room, u: User | null) => !!u && (room.ownerId === u.id || u.role === "admin");

export async function joinClan(slug: string, u: User) {
  if (!(await clanRoom(slug))) return { error: "That company isn't in the city." };
  await put<ClanMember>("clanMembers", { id: memberId(slug, u.id), slug, userId: u.id, joinedAt: new Date().toISOString() });
  return { ok: true };
}
export async function leaveClan(slug: string, userId: string) {
  await remove("clanMembers", memberId(slug, userId));
}
export async function myClans(u: User) {
  const mine = new Set((await clanMembers()).filter((m) => m.userId === u.id).map((m) => m.slug));
  return (await clanRooms()).filter((r) => mine.has(r.slug) || r.ownerId === u.id).map((r) => r.slug);
}

// ---------- friends ----------
export const pairId = (x: string, y: string) => [x, y].sort().join(":");
export async function friendships(uid: string) {
  return (await all<Friendship>("friends")).filter((f) => f.a === uid || f.b === uid);
}
export async function areFriends(x: string, y: string) {
  return (await get<Friendship>("friends", pairId(x, y)))?.status === "accepted";
}
export async function befriend(u: User, otherId: string, action: "request" | "accept" | "decline" | "remove") {
  if (otherId === u.id) return { error: "That's you!" };
  const other = await get<User>("users", otherId);
  if (!other) return { error: "No one by that id." };
  const id = pairId(u.id, otherId);
  const f = await get<Friendship>("friends", id);
  if (action === "request") {
    if (f?.status === "accepted") return { ok: true, status: "accepted" };
    // they already asked you: asking back accepts
    if (f && f.requestedBy !== u.id) return befriend(u, otherId, "accept");
    const [a, b] = [u.id, otherId].sort();
    await put<Friendship>("friends", { id, a, b, requestedBy: u.id, status: "pending", createdAt: new Date().toISOString() });
    return { ok: true, status: "pending" };
  }
  if (action === "accept") {
    if (!f || f.requestedBy === u.id) return { error: "There's no request to accept." };
    await put<Friendship>("friends", { ...f, status: "accepted" });
    return { ok: true, status: "accepted" };
  }
  if (f) await remove("friends", id);
  return { ok: true, status: "none" };
}

// ---------- channels ----------
// global · clan:<slug> · dm:<userA>:<userB> (sorted) · sig:<meetingId>:<userId> (meeting signals, private)
export const dmChannel = (x: string, y: string) => `dm:${pairId(x, y)}`;

export async function canRead(channel: string, u: User | null) {
  if (channel === "global") return true;
  if (!u) return false;
  if (channel.startsWith("clan:")) {
    const room = await clanRoom(channel.slice(5));
    return !!room && (u.role === "admin" || (await isMember(room.slug, u, room)));
  }
  if (channel.startsWith("dm:")) {
    const [, a, b] = channel.split(":");
    return u.id === a || u.id === b;
  }
  return false;
}

export async function canPost(channel: string, u: User | null) {
  if (!u) return false;
  if (channel === "global") return true;
  if (channel.startsWith("dm:")) {
    const [, a, b] = channel.split(":");
    return (u.id === a || u.id === b) && (await areFriends(a, b));
  }
  return canRead(channel, u);
}

// a gentle limit: one message every 700 ms per person
const lastPost = new Map<string, number>();
export function tooFast(uid: string) {
  const now = Date.now();
  if (now - (lastPost.get(uid) ?? 0) < 700) return true;
  lastPost.set(uid, now);
  return false;
}

// ---------- meetings ----------
export async function meetings(slug?: string) {
  const list = await all<Meeting>("meetings");
  return slug ? list.filter((m) => m.slug === slug) : list;
}
export async function liveMeeting(slug: string) {
  return (await meetings(slug)).find((m) => m.status === "live") ?? null;
}
export async function startMeeting(room: Room, u: User, title: string) {
  const live = await liveMeeting(room.slug);
  if (live) return live;
  const m: Meeting = { id: randomUUID(), slug: room.slug, hostId: u.id, title: title.trim().slice(0, 80) || `${room.live?.profile.name ?? room.slug} meeting`, status: "live", startedAt: new Date().toISOString(), endedAt: null };
  await put("meetings", m);
  return m;
}
export async function endMeeting(m: Meeting) {
  await put<Meeting>("meetings", { ...m, status: "ended", endedAt: new Date().toISOString() });
  for (const p of await peers(m.id, true)) await remove("meetPeers", p.id);
}

/** Who is in a meeting right now (drops anyone who stopped polling). */
export async function peers(meetingId: string, includeStale = false) {
  const now = Date.now();
  const list = (await all<Peer>("meetPeers")).filter((p) => p.meetingId === meetingId);
  if (includeStale) return list;
  const live: Peer[] = [];
  for (const p of list) {
    if (now - Date.parse(p.lastSeen) > PEER_STALE_MS) await remove("meetPeers", p.id);
    else live.push(p);
  }
  return live;
}
export async function touchPeer(meetingId: string, uid: string, state?: Partial<Pick<Peer, "mic" | "cam" | "screen">>) {
  const id = `${meetingId}:${uid}`;
  const prev = await get<Peer>("meetPeers", id);
  const now = new Date().toISOString();
  const p: Peer = { id, meetingId, userId: uid, joinedAt: prev?.joinedAt ?? now, lastSeen: now, mic: prev?.mic ?? true, cam: prev?.cam ?? false, screen: prev?.screen ?? false, ...state };
  await put("meetPeers", p);
  return p;
}
export async function leaveMeeting(meetingId: string, uid: string) {
  await remove("meetPeers", `${meetingId}:${uid}`);
}
