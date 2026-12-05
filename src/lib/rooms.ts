import { randomUUID } from "crypto";
import { all, get, put } from "./store";
import { SEED_ROOMS, ART } from "./seed";
import type { PublicRoom, Room, Profile, RoomArt } from "./types";

const ROOMS = "rooms";
const NEW_FOR_MS = 1000 * 60 * 60 * 24 * 3; // "new arrival" badge for 3 days

// The 2×2 plaza occupies cells (0,0)…(1,1).
export const PLAZA_CELLS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
export const isPlaza = (x: number, y: number) => (x === 0 || x === 1) && (y === 0 || y === 1);

// Bump when the demo rooms' art or profiles change; existing seed rooms are refreshed in place (votes kept).
const SEED_VERSION = 2;

let seeding: Promise<void> | null = null;
async function ensureSeed() {
  seeding ??= (async () => {
    const existing = await all<Room & { id: string }>(ROOMS);
    const meta = await get<{ id: string; version: number }>("meta", "seed");
    if (existing.length && meta?.version === SEED_VERSION) return;
    const now = Date.now();
    for (const [i, s] of SEED_ROOMS.entries()) {
      const prev = existing.find((r) => r.slug === s.slug && !r.ownerId);
      if (existing.length && !prev) continue; // never re-add a demo room an admin removed
      const at = prev?.createdAt ?? new Date(now - (SEED_ROOMS.length - i) * 3600_000 * 20).toISOString();
      await put(ROOMS, {
        id: prev?.id ?? randomUUID(), slug: s.slug, ownerId: null, gx: s.gx, gy: s.gy, status: "approved",
        live: { profile: s.profile, art: ART[s.slug] }, draft: null, reviewNote: null,
        votes: prev?.votes ?? s.votes, createdAt: at, approvedAt: prev?.approvedAt ?? at,
      } satisfies Room);
    }
    await put("meta", { id: "seed", version: SEED_VERSION });
  })().catch((e) => {
    seeding = null;
    throw e;
  });
  return seeding;
}

export async function listRooms(): Promise<Room[]> {
  await ensureSeed();
  return all<Room & { id: string }>(ROOMS);
}

export function toPublic(r: Room): PublicRoom | null {
  if (!r.live || r.gx === null || r.gy === null) return null;
  return {
    slug: r.slug, gx: r.gx, gy: r.gy, profile: r.live.profile, art: r.live.art, votes: r.votes,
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

/** Free cells that share an edge with the plaza or an approved room, nearest to the centre first. */
export function openCells(rooms: { gx: number | null; gy: number | null }[]) {
  const taken = new Set<string>(PLAZA_CELLS.map(([x, y]) => `${x},${y}`));
  for (const r of rooms) if (r.gx !== null && r.gy !== null) taken.add(`${r.gx},${r.gy}`);
  const open = new Map<string, [number, number]>();
  for (const key of taken) {
    const [x, y] = key.split(",").map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!taken.has(k)) open.set(k, [x + dx, y + dy]);
    }
  }
  return [...open.values()].sort(
    (a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5) || a[1] - b[1] || a[0] - b[0],
  );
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
