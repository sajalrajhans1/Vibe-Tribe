import LOTS_JSON from "./lots.json";
import { randomUUID } from "crypto";
import { all, get, namespace, put } from "./store";
import { SEED_ROOMS, SEED_BUILDERS, ART } from "./seed";
import type { PublicRoom, Room, Profile, RoomArt } from "./types";
import { displayArt } from "./starter";

const ROOMS = "rooms";
const NEW_FOR_MS = 1000 * 60 * 60 * 24 * 3; // "new arrival" badge for 3 days

// The 2×2 plaza occupies cells (0,0)…(1,1).
export const PLAZA_CELLS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
export const isPlaza = (x: number, y: number) => (x === 0 || x === 1) && (y === 0 || y === 1);

// Bump when the demo rooms' art or profiles change; existing seed rooms are refreshed in place (votes kept).
// v15 (16.7): the founding projects start clean: no made-up votes (only real people's votes count), and all of them
// listed "now", so they are the newest projects in the city.
// v16 (16.9): the founding builders get profiles and are listed as their projects' owners.
// v17 (16.9): the founding projects' covers are screenshots of their real landing pages.
// v18: SR Media and ViriVox get their real logos (the marks on their buildings).
const SEED_VERSION = 18;
const FRESH_START = 15;

// one seeding run per world (the public city, and the judges' city under "demo:")
const seeding = new Map<string, Promise<void>>();
async function ensureSeed() {
  const ns = await namespace();
  if (!seeding.has(ns)) seeding.set(ns, (async () => {
    const existing = await all<Room & { id: string }>(ROOMS);
    const meta = await get<{ id: string; version: number }>("meta", "seed");
    if (existing.length && meta?.version === SEED_VERSION) return;
    const now = Date.now();
    const fresh = (meta?.version ?? 0) < FRESH_START;
    // real people's votes, per room id (the "votes" collection: one doc per room and person)
    const real = new Map<string, number>();
    if (fresh) for (const v of await all<{ id: string; value: number }>("votes")) {
      const rid = v.id.slice(0, v.id.indexOf(":"));
      real.set(rid, (real.get(rid) ?? 0) + Math.sign(v.value));
    }
    const nowIso = new Date(now).toISOString();
    for (const s of SEED_ROOMS) {
      const prev = existing.find((r) => r.slug === s.slug && !r.ownerId);
      // never re-add a demo room an admin removed; a room first seeded in a newer version is added once
      if (existing.length && !prev && (s.since ?? 0) <= (meta?.version ?? 0)) continue;
      const at = fresh ? nowIso : prev?.createdAt ?? nowIso;
      await put(ROOMS, {
        id: prev?.id ?? randomUUID(), slug: s.slug, ownerId: null, gx: s.gx, gy: s.gy, status: "approved",
        live: { profile: { ...s.profile, shot: `/brands/${s.slug}/site.webp?v=1` }, art: ART[s.slug] }, draft: null, reviewNote: null,
        votes: prev ? (fresh ? real.get(prev.id) ?? 0 : prev.votes) : s.votes, createdAt: at, approvedAt: fresh ? at : prev?.approvedAt ?? at,
      } satisfies Room);
    }
    await seedBuilders(nowIso);
    await put("meta", { id: "seed", version: SEED_VERSION });
  })().catch((e) => {
    seeding.delete(ns);
    throw e;
  }));
  return seeding.get(ns)!;
}

/** v16.9: the founding builders as profiles (shown, never signed in to), each a co-owner of their projects. */
async function seedBuilders(nowIso: string) {
  const rooms = await all<Room & { id: string }>(ROOMS);
  for (const b of SEED_BUILDERS) {
    const prev = await get<Record<string, unknown> & { id: string }>("users", b.id);
    await put("users", {
      ...prev, id: b.id, email: `${b.id}@builders.vibetribe.invalid`, name: b.name, role: "member", via: "join",
      listingPaidAt: null, createdAt: (prev?.createdAt as string | undefined) ?? nowIso, avatar: b.avatar, headline: b.headline, bio: b.bio,
      location: b.location ?? "", links: b.links, emailVerified: true,
    });
    for (const slug of b.projects) {
      const r = rooms.find((x) => x.slug === slug && !x.ownerId);
      if (!r) continue;
      const m = await get<{ id: string; coOwners?: string[] } & Record<string, unknown>>("projectMeta", r.id);
      const co = new Set(m?.coOwners ?? []);
      if (co.has(b.id)) continue;
      co.add(b.id);
      await put("projectMeta", { links: [], ...m, id: r.id, coOwners: [...co] });
    }
  }
}

export async function listRooms(): Promise<Room[]> {
  await ensureSeed();
  return all<Room & { id: string }>(ROOMS);
}

export function toPublic(r: Room): PublicRoom | null {
  if (!r.live || r.gx === null || r.gy === null) return null;
  return {
    slug: r.slug, gx: r.gx, gy: r.gy, profile: r.live.profile, art: displayArt(r.live.art, r.live.profile, r.slug), votes: r.votes,
    approvedAt: r.approvedAt, isNew: !!r.approvedAt && Date.now() - Date.parse(r.approvedAt) < NEW_FOR_MS && !!r.ownerId,
  };
}

export async function publicRooms(): Promise<PublicRoom[]> {
  return (await listRooms()).map(toPublic).filter((x): x is PublicRoom => !!x);
}

export async function roomBySlug(slug: string) {
  return (await listRooms()).find((r) => r.slug === slug) ?? null;
}

export async function roomById(id: string) {
  await ensureSeed();
  return get<Room & { id: string }>(ROOMS, id);
}

export async function saveRoom(r: Room) {
  return put(ROOMS, r as Room & { id: string });
}

/** The buildable member district: cells gx, gy in [-4, 5] (docs/world-v2-plan.md 5.1). */
export const inDistrict = (x: number, y: number) => x >= -4 && x <= 5 && y >= -4 && y <= 5;

/**
 * Lots: where rooms may stand (written by scripts/make-lots.mjs; the plate paints a compound on each).
 * Inner lots sit on a spaced lattice in the Commons, never straight behind or in front of the tower;
 * outer lots line the far side of the ring road. Nearest to the Tribe Center first.
 */
export const LOTS = LOTS_JSON as [number, number][];
const LOT_SET = new Set(LOTS.map(([x, y]) => `${x},${y}`));
export const isLot = (x: number, y: number) => LOT_SET.has(`${x},${y}`);

/** Free lots, nearest to the Tribe Center first. */
export function openCells(rooms: { gx: number | null; gy: number | null }[]) {
  const taken = new Set(rooms.filter((r) => r.gx !== null && r.gy !== null).map((r) => `${r.gx},${r.gy}`));
  return LOTS.filter(([x, y]) => !taken.has(`${x},${y}`));
}

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "room";
}

export async function uniqueSlug(base: string, exceptId?: string) {
  const rooms = await listRooms();
  let slug = slugify(base);
  let n = 2;
  while (rooms.some((r) => r.slug === slug && r.id !== exceptId)) slug = `${slugify(base)}-${n++}`;
  return slug;
}

export type DraftInput = { profile: Profile; art: RoomArt; source: string };
