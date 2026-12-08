// Member rooms: every route (MCP, API, PDF, PNG upload) creates or updates one private draft.
// Visitors only ever see `live`, the last approved version (docs/world-v2-plan.md 11).
import { randomUUID } from "crypto";
import { z } from "zod";
import MANIFEST from "./art-manifest.json";
import { saveUser, type User } from "./auth";
import { listRooms, openCells, roomById, saveRoom, uniqueSlug, isLot } from "./rooms";
import { MOTION_HELP, MOTIONS, type DraftSource, type FixPart, type Profile, type Room, type RoomArt } from "./types";

type Outcome = Promise<{ error: string } | { room: Room }>;

/** Art a draft shows until the member sends their own: a plot under construction. */
export const STARTER_ART = (MANIFEST as Record<string, RoomArt>)["plot-c"];

export const ProfileInput = z.object({
  name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(140),
  story: z.string().trim().max(2000),
  category: z.string().trim().max(40),
  audience: z.string().trim().max(300),
  problem: z.string().trim().max(600),
  price: z.string().trim().max(120),
  location: z.string().trim().max(80),
  stat: z.string().trim().max(120),
  ctaLabel: z.string().trim().max(40),
  ctaUrl: z.string().trim().max(300).refine((u) => !u || /^https?:\/\//.test(u), "must start with http:// or https://"),
  contact: z.string().trim().max(200),
  accent: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "a hex colour like #3ee08a"),
  // v14: a square logo image, shown on the rooftop sign of the starter building until the member sends their own art
  logo: z.string().trim().max(300).refine((u) => !u || /^https:\/\//.test(u) || /^\/api\/img\/[a-f0-9-]{36}-960$/.test(u) || /^\/ui\/logo-[1-8]\.webp$/.test(u), "must start with https://"),
  featured: z.array(z.object({ title: z.string().trim().min(1).max(80), description: z.string().trim().max(300), url: z.string().trim().max(300).optional() })).max(6),
  owner: z.string().trim().max(80),
  // v14: dated updates for the profile's Updates tab (brief p17), newest first
  motion: z.enum(MOTIONS),
  updates: z.array(z.object({ date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "a date like 2026-12-06"), text: z.string().trim().min(1).max(280) })).max(10),
}).partial();
export type ProfilePatch = z.infer<typeof ProfileInput>;

/** The questions an agent (or the PDF) asks the member (brief p17). */
export const QUESTIONS = [
  { field: "name", q: "What is your product or brand called?" },
  { field: "owner", q: "Whose name should show as the owner?" },
  { field: "tagline", q: "One line: what does it do?" },
  { field: "story", q: "Tell its story: why you built it and where it is going." },
  { field: "audience", q: "Who is it for?" },
  { field: "problem", q: "What problem does it solve for them?" },
  { field: "price", q: "What does it cost?" },
  { field: "location", q: "Where are you based (country)?" },
  { field: "stat", q: "A dated user or sales count, e.g. \"1,200 users on 5 Dec 2026\"." },
  { field: "featured", q: "Up to six pieces of featured work: title, one line, link." },
  { field: "contact", q: "How should people contact you? (an email or a contact page link)" },
  { field: "logo", q: "A link to a square logo image (https://…)." },
  { field: "motion", q: "Pick a light effect for your building: beacon, signal, steam or none." },
  { field: "updates", q: "Any recent news? Each update gets a date (use post_update for new ones later)." },
  { field: "ctaUrl", q: "The link your main button should open (with its label in ctaLabel)." },
] as const;

const blankProfile = (u: User): Profile => ({
  name: u.name, owner: u.name, tagline: "", story: "", category: "Builder", ctaLabel: "Visit", ctaUrl: "", accent: "#3ee08a",
});

/** The project the member is working on: the one they picked, else one not in the city yet, else their first. */
export async function myRoom(u: User) {
  const mine = (await listRooms()).filter((r) => r.ownerId === u.id);
  return mine.find((r) => r.id === u.activeRoom) ?? mine.find((r) => !r.live) ?? mine[0] ?? null;
}
/** Everything the member owns, newest first. */
export async function myRooms(u: User) {
  return (await listRooms()).filter((r) => r.ownerId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
/** v18: "Add another project": a fresh draft (or the unfinished one, if there already is one) becomes the active project. */
export async function startAnotherProject(u: User) {
  const open = (await myRooms(u)).find((r) => !r.live);
  let r = open;
  if (!r) {
    const now = new Date().toISOString();
    r = {
      id: randomUUID(), slug: await uniqueSlug(`${u.name} new`), ownerId: u.id, gx: null, gy: null, status: "draft",
      live: null, draft: { profile: { ...blankProfile(u), name: "My new project" }, art: STARTER_ART, source: "web", submittedAt: "" },
      reviewNote: null, routes: {}, revisions: [], votes: 0, createdAt: now, approvedAt: null,
    } satisfies Room;
    await saveRoom(r);
  }
  u.activeRoom = r.id;
  await saveUser(u);
  return r;
}
/** v18: work on one of your own projects (the wizard's "Make changes" for a project that's already live). */
export async function pickProject(u: User, slugOrId: string) {
  const r = (await myRooms(u)).find((x) => x.slug === slugOrId || x.id === slugOrId);
  if (r && u.activeRoom !== r.id) {
    u.activeRoom = r.id;
    await saveUser(u);
  }
  return r ?? null;
}

/** Creates the member's room and private draft if missing, and records which route touched it. */
export async function touchDraft(u: User, source: DraftSource | "web", patch?: { profile?: ProfilePatch; art?: RoomArt }) {
  const now = new Date().toISOString();
  let r = await myRoom(u);
  if (!r) {
    r = {
      id: randomUUID(), slug: await uniqueSlug(u.name), ownerId: u.id, gx: null, gy: null, status: "draft",
      live: null, draft: null, reviewNote: null, routes: {}, revisions: [], votes: 0, createdAt: now, approvedAt: null,
    } satisfies Room;
  }
  const base = r.draft ?? (r.live ? { ...r.live, source, submittedAt: "" } : { profile: blankProfile(u), art: STARTER_ART, source, submittedAt: "" });
  const profile = { ...base.profile, ...clean(patch?.profile) } as Profile;
  r.draft = { profile, art: patch?.art ?? base.art, source, submittedAt: base.submittedAt };
  if (patch?.profile?.name && !r.live) r.slug = await uniqueSlug(patch.profile.name, r.id);
  // an edit to an approved or sent-back room goes back to draft; visitors keep the last approved version
  if (patch && r.status !== "draft" && r.status !== "pending") r.status = "draft";
  // edits from the dashboard form ("web") never tick a route; only a real authenticated call does
  if (source !== "web") {
    r.routes = { ...r.routes, [source]: now };
    r.revisions = [...(r.revisions ?? []), { source, at: now }].slice(-50);
  }
  await saveRoom(r);
  return r;
}

function clean(p?: ProfilePatch) {
  if (!p) return {};
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
}

export async function submitDraft(u: User): Outcome {
  const r = await myRoom(u);
  if (!r?.draft) return { error: "Nothing to submit yet: save a profile or art first." };
  if (!r.draft.profile.tagline || !r.draft.profile.story) return { error: "Add at least a tagline and a story before submitting." };
  r.status = "pending";
  r.reviewNote = null;
  r.reviewFix = [];
  r.draft.submittedAt = new Date().toISOString();
  await saveRoom(r);
  return { room: r };
}

/** The open cell a draft would take: the nearest free cell touching the plaza or a room. */
export async function proposedCell(r: Room): Promise<[number, number] | null> {
  if (r.gx !== null && r.gy !== null) return [r.gx, r.gy];
  const rooms = (await listRooms()).filter((x) => x.live && x.id !== r.id);
  return openCells(rooms)[0] ?? null;
}

export async function approve(roomId: string, cell?: [number, number]): Outcome {
  const r = await roomById(roomId);
  if (!r?.draft) return { error: "No draft to approve" };
  if (r.gx === null || r.gy === null) {
    const rooms = (await listRooms()).filter((x) => x.live && x.id !== r.id);
    const open = openCells(rooms);
    const c = cell && open.some(([x, y]) => x === cell[0] && y === cell[1]) ? cell : open[0];
    if (!c || !isLot(c[0], c[1])) return { error: "No open plot left" };
    [r.gx, r.gy] = c;
  }
  r.live = { profile: r.draft.profile, art: r.draft.art };
  r.status = "approved";
  r.reviewNote = null;
  r.reviewFix = [];
  r.approvedAt = new Date().toISOString();
  await saveRoom(r);
  return { room: r };
}

export async function sendBack(roomId: string, note: string, fix: FixPart[] = []): Outcome {
  const r = await roomById(roomId);
  if (!r) return { error: "Room not found" };
  r.status = "rejected";
  r.reviewFix = [...new Set(fix)];
  r.reviewNote = note.trim().slice(0, 1000) || "Please change the parts marked below and send it again.";
  await saveRoom(r);
  return { room: r };
}

/** Admin (v15): take a room out of the city. Its plot frees up; the owner keeps their draft and can resubmit. */
export async function removeFromCity(roomId: string, note?: string): Outcome {
  const r = await roomById(roomId);
  if (!r) return { error: "Room not found" };
  if (r.live && !r.draft) r.draft = { ...r.live, source: "api", submittedAt: "" };
  r.live = null;
  r.gx = r.gy = null;
  r.status = "rejected";
  r.reviewNote = note?.trim().slice(0, 1000) || "Removed from the city by an admin.";
  await saveRoom(r);
  return { room: r };
}

/** What the member, their agent or the PDF needs to build a room (brief p6-p8). */
export function brief(origin: string, u: User, r: Room | null) {
  return {
    member: { name: u.name, email: u.email },
    room: r ? { slug: r.slug, status: r.status, reviewNote: r.reviewNote, routes: r.routes ?? {} } : null,
    template: {
      png: `${origin}/api/template.png`,
      note: "The empty plot every room is built on. Keep its exact footprint, plinth, camera and lighting.",
      camera: "true isometric 2:1 dimetric; verticals stay vertical; no perspective",
      light: "soft late-morning sun from the upper left; short shadows to the lower right",
    },
    rules: [
      "Deliver a transparent PNG between 512 and 4096 px on each side, at most 8 MB.",
      "At least 25% of the pixels must be transparent and all four corners fully transparent.",
      "Keep edges clear: nothing may touch the image border.",
      "Build on the template's footprint; nothing overhangs the plot.",
      "Put your logo big on the roof, readable from far away, and make the building show what your product does.",
      "Include a mainframe screen at ground level on the front-right facade (it opens your profile).",
      "No people, figures or animals; no text other than your mark.",
      "Keep the art still: the city adds motion in CSS/SVG. Choose it with the profile field `motion`: " +
        MOTIONS.map((m) => `${m} (${MOTION_HELP[m]})`).join(", ") + ".",
    ],
    questions: QUESTIONS,
    prompt:
      `Build ${r?.draft?.profile.name ?? u.name}'s office on the empty plot in the template image, keeping its exact footprint, plinth, camera angle ` +
      "and lighting. A complete closed building whose architecture makes it obvious what the product does. On the roof, a giant 3D sculpture " +
      "of the logo facing the viewer. A glowing mainframe screen on the front-right facade at ground level. Photoreal tilt-shift miniature, " +
      "warm white stone, glass, light oak, greenery; the brand colour only on the logo, trims and screens. Isolate it on a transparent background.",
    routes: {
      mcp: `${origin}/api/mcp`,
      api: `${origin}/api/v1/draft`,
      pdf: `${origin}/api/brief.pdf`,
      upload: `${origin}/dashboard`,
    },
  };
}

/** What the API, MCP and dashboard report about a member's room. */
export const draftView = (r: Room) => ({
  id: r.id, slug: r.slug, status: r.status, reviewNote: r.reviewNote, reviewFix: r.reviewFix ?? [], routes: r.routes ?? {},
  draft: r.draft && { profile: r.draft.profile, art: r.draft.art.url, submittedAt: r.draft.submittedAt || null },
  live: !!r.live,
});
