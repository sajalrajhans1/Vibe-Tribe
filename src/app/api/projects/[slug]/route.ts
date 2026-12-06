import { z } from "zod";
import { currentUser, saveUser, type User } from "@/lib/auth";
import { isPictureRef } from "@/lib/avatars";
import { append, recent } from "@/lib/chat-store";
import { clanMembers, isMember, joinClan, leaveClan, meetings, person } from "@/lib/community";
import { fail, json } from "@/lib/http";
import { roomBySlug } from "@/lib/rooms";
import {
  addComment, avatarUrl, projectBanner, CHAT_THEMES, comments, donate, donations, isOwner, myCommentVotes, projectMeta, saveProjectMeta,
  saveUpload, scheduleMeeting, scoreboard, voteComment, type Scheduled,
} from "@/lib/social";
import { get, put } from "@/lib/store";

const live = async (slug: string) => {
  const r = await roomBySlug(slug);
  return r?.live && r.gx !== null ? r : null;
};

/** v16: one project: its page, reputation, comments (threaded), members, meetings and, for its owners, the back room. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const room = await live(slug);
  if (!room) return fail("That project isn't in the city.", 404);
  const u = await currentUser();
  const [{ projects, users }, meta, cs, ms, mem, owner] = await Promise.all([
    scoreboard(), projectMeta(room), comments(slug), meetings(slug), clanMembers(slug), isOwner(room, u),
  ]);
  const byId = new Map(users.map((x) => [x.id, x]));
  const who = (id: string) => { const x = byId.get(id); return x ? person(x) : { id, name: "Someone", avatar: avatarUrl({ id }), headline: "", online: false, admin: false, bio: "" }; };
  const stats = projects.get(slug)!;
  const memberIds = new Set(mem.map((m) => m.userId));
  if (room.ownerId) memberIds.add(room.ownerId);
  meta.coOwners.forEach((c) => memberIds.add(c));
  const p = room.live!.profile;
  const myVote = u ? (await get<{ id: string; value: number }>("votes", `${room.id}:${u.id}`))?.value ?? 0 : 0;
  const now = Date.now();
  const sched = (ms as Scheduled[]).filter((m) => m.status === "scheduled" && m.startsAt && Date.parse(m.startsAt) + (m.minutes ?? 30) * 60_000 > now - 3600_000)
    .sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!));
  const visibleComments = cs.filter((c) => !c.deleted || cs.some((x) => x.parentId === c.id));
  const body: Record<string, unknown> = {
    slug, profile: p, banner: projectBanner(slug, meta.banner, p), about: meta.about || p.story, links: meta.links, theme: meta.chat.theme,
    verified: !!room.approvedAt, approvedAt: room.approvedAt, votes: room.votes, myVote, stats,
    owners: [room.ownerId, ...meta.coOwners].filter((x): x is string => !!x).map(who),
    members: [...memberIds].map(who).sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name)),
    isMember: await isMember(slug, u, room), isOwner: owner, bell: !!u?.bells?.includes(slug),
    comments: visibleComments.map((c) => ({ ...c, body: c.deleted ? "" : c.body, user: c.deleted ? null : who(c.userId) })),
    myCommentVotes: await myCommentVotes(u, visibleComments.map((c) => c.id)),
    meetings: sched.map((m) => ({ id: m.id, title: m.title, agenda: m.agenda ?? "", startsAt: m.startsAt, minutes: m.minutes ?? 30, host: who(m.hostId), going: m.rsvps?.length ?? 0, rsvp: !!u && !!m.rsvps?.includes(u.id) })),
    liveMeeting: ms.find((m) => m.status === "live") ? { id: ms.find((m) => m.status === "live")!.id, title: ms.find((m) => m.status === "live")!.title } : null,
  };
  if (owner) {
    const ds = await donations(slug);
    const msgs = await recent([`clan:${slug}`], 400);
    const counts = new Map<string, number>();
    for (const m of msgs) counts.set(m.userId, (counts.get(m.userId) ?? 0) + 1);
    body.back = {
      chat: meta.chat, coOwners: meta.coOwners, links: meta.links, about: meta.about ?? "", bannerRef: meta.banner ?? "",
      blocked: meta.chat.blocked.map(who),
      active: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id, n]) => ({ ...who(id), messages: n })),
      donations: ds.sort((a, b) => b.at.localeCompare(a.at)).map((d) => ({ ...d, avatar: d.userId ? avatarUrl(byId.get(d.userId) ?? { id: d.userId }) : null })),
      donated: ds.reduce((a, d) => a + d.amount, 0),
      bells: users.filter((x) => x.bells?.includes(slug)).length,
    };
  }
  return json(body);
}

const Link = z.object({ label: z.string().trim().min(1).max(40), url: z.string().trim().url().max(300).refine((v) => /^https?:\/\//.test(v), "Links start with http") });
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("leave") }),
  z.object({ action: z.literal("comment"), body: z.string().trim().min(1).max(2000), parentId: z.string().uuid().nullable() }),
  z.object({ action: z.literal("commentVote"), id: z.string().uuid(), value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }),
  z.object({ action: z.literal("deleteComment"), id: z.string().uuid() }),
  z.object({ action: z.literal("donate"), amount: z.number().min(1).max(500), message: z.string().max(200).default("") }),
  z.object({ action: z.literal("bell"), on: z.boolean() }),
  z.object({ action: z.literal("rsvp"), id: z.string().uuid(), going: z.boolean() }),
  // owners only
  z.object({ action: z.literal("schedule"), title: z.string().trim().min(2).max(80), agenda: z.string().max(600).default(""), startsAt: z.string().datetime(), minutes: z.number().int().min(15).max(240) }),
  z.object({ action: z.literal("cancelMeeting"), id: z.string().uuid() }),
  z.object({ action: z.literal("notify"), id: z.string().uuid() }),
  z.object({ action: z.literal("page"), about: z.string().max(1200).optional(), links: z.array(Link).max(6).optional(), banner: z.string().max(3_000_000).optional() }),
  z.object({ action: z.literal("chat"), theme: z.enum(CHAT_THEMES as [string, ...string[]]).optional(), censor: z.boolean().optional() }),
  z.object({ action: z.literal("block"), userId: z.string(), on: z.boolean() }),
  z.object({ action: z.literal("coOwner"), userId: z.string(), on: z.boolean() }),
]);

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const room = await live(slug);
  if (!room) return fail("That project isn't in the city.", 404);
  const u = await currentUser();
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return fail(b.error.issues[0]?.message ?? "Bad request");
  const d = b.data;
  // donations work for guests too (test mode: nothing is charged)
  if (d.action === "donate") return json({ donation: await donate(slug, u, d.amount, d.message) }, 201);
  if (!u) return fail("Sign in to take part.", 401);
  const meta = await projectMeta(room);
  const owner = await isOwner(room, u);
  const needOwner = () => (owner ? null : fail("Only this project's owners can do that.", 403));

  switch (d.action) {
    case "join": {
      if (meta.chat.blocked.includes(u.id)) return fail("This community has blocked you.", 403);
      const r = await joinClan(slug, u);
      return "error" in r ? fail(r.error!, 404) : json({ ok: true });
    }
    case "leave":
      if (room.ownerId === u.id) return fail("You own this project, so you stay in its community.", 409);
      await leaveClan(slug, u.id);
      return json({ ok: true });
    case "comment":
      if (meta.chat.blocked.includes(u.id)) return fail("This community has blocked you.", 403);
      return json({ comment: await addComment(slug, u, d.body, d.parentId) }, 201);
    case "commentVote":
      return json({ comment: await voteComment(d.id, u, d.value) });
    case "deleteComment": {
      const c = (await comments(slug)).find((x) => x.id === d.id);
      if (!c) return fail("That comment is gone.", 404);
      if (c.userId !== u.id && !owner) return fail("You can only delete your own comments.", 403);
      await put("comments", { ...c, deleted: true, body: "" });
      return json({ ok: true });
    }
    case "bell": {
      const bells = new Set(u.bells ?? []);
      if (d.on) bells.add(slug);
      else bells.delete(slug);
      await saveUser({ ...u, bells: [...bells] });
      return json({ bell: d.on });
    }
    case "rsvp": {
      const m = await get<Scheduled>("meetings", d.id);
      if (!m || m.slug !== slug) return fail("That meeting is gone.", 404);
      const set = new Set(m.rsvps ?? []);
      if (d.going) set.add(u.id);
      else set.delete(u.id);
      await put("meetings", { ...m, rsvps: [...set] });
      return json({ going: set.size, rsvp: d.going });
    }
  }
  const no = needOwner();
  if (no) return no;
  switch (d.action) {
    case "schedule": {
      if (Date.parse(d.startsAt) < Date.now() - 5 * 60_000) return fail("Pick a time in the future.");
      const m = await scheduleMeeting(room, u, d);
      await append(`clan:${slug}`, u.id, `📅 scheduled “${m.title}” for ${new Date(d.startsAt).toUTCString().slice(0, 22)} UTC. Turn on the bell to get a reminder.`);
      return json({ meeting: m }, 201);
    }
    case "cancelMeeting": {
      const m = await get<Scheduled>("meetings", d.id);
      if (!m || m.slug !== slug) return fail("That meeting is gone.", 404);
      await put("meetings", { ...m, status: "ended", endedAt: new Date().toISOString() });
      return json({ ok: true });
    }
    case "notify": {
      const m = await get<Scheduled>("meetings", d.id);
      if (!m || m.slug !== slug) return fail("That meeting is gone.", 404);
      await put("meetings", { ...m, notifiedAt: new Date().toISOString() });
      await append(`clan:${slug}`, u.id, `🔔 reminder: “${m.title}” starts ${new Date(m.startsAt!).toUTCString().slice(0, 22)} UTC.`);
      return json({ ok: true });
    }
    case "page": {
      let banner = meta.banner;
      if (d.banner !== undefined) {
        if (d.banner.startsWith("data:")) banner = await saveUpload(d.banner, "banner").catch((e) => { throw e; });
        else if (d.banner === "" || isPictureRef(d.banner, "banner")) banner = d.banner || undefined;
        else return fail("Pick a banner or upload one.");
      }
      await saveProjectMeta({ ...meta, banner, ...(d.about !== undefined && { about: d.about.trim() }), ...(d.links && { links: d.links }) });
      return json({ ok: true });
    }
    case "chat":
      await saveProjectMeta({ ...meta, chat: { ...meta.chat, ...(d.theme && { theme: d.theme as typeof meta.chat.theme }), ...(d.censor !== undefined && { censor: d.censor }) } });
      return json({ ok: true });
    case "block": {
      if (d.userId === room.ownerId || meta.coOwners.includes(d.userId)) return fail("Owners can't be blocked.", 409);
      const set = new Set(meta.chat.blocked);
      if (d.on) set.add(d.userId);
      else set.delete(d.userId);
      if (d.on) await leaveClan(slug, d.userId);
      await saveProjectMeta({ ...meta, chat: { ...meta.chat, blocked: [...set] } });
      return json({ ok: true });
    }
    case "coOwner": {
      if (room.ownerId !== u.id && u.role !== "admin") return fail("Only the main owner can change co-owners.", 403);
      if (!(await get<User>("users", d.userId))) return fail("No such person.", 404);
      const set = new Set(meta.coOwners);
      if (d.on) set.add(d.userId);
      else set.delete(d.userId);
      if (d.on) await joinClan(slug, (await get<User>("users", d.userId))!);
      await saveProjectMeta({ ...meta, coOwners: [...set] });
      return json({ ok: true });
    }
  }
  return fail("Bad request");
}
