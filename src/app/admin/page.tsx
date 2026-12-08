import type { Metadata } from "next";
import type { QueueItem } from "@/components/member/AdminQueue";
import BackOffice, { type BackOfficeData } from "@/components/member/BackOffice";
import AdminSignIn from "@/components/member/AdminSignIn";
import { currentUser, type User } from "@/lib/auth";
import { recent } from "@/lib/chat-store";
import { clanMembers, isOnline, meetings, peers, type Friendship } from "@/lib/community";
import { proposedCell } from "@/lib/drafts";
import { displayArt } from "@/lib/starter";
import { listRooms, openCells } from "@/lib/rooms";
import { all, namespace } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Back office — Vibe Tribe" };

const ORDER = { pending: 0, rejected: 1, draft: 2, approved: 3 } as Record<string, number>;

/** v15: the admin back office (review queue, city, people, chat moderation, meetings). */
export default async function AdminPage() {
  const u = await currentUser();
  const sandbox = (await namespace()) === "demo:";
  // v18: the back office has its own door: email + admin code, then straight back here
  if (!u || u.role !== "admin") return <AdminSignIn signedInAs={u?.name ?? null} sandbox={sandbox} />;
  const [rooms, users, members, friends, ms, chat] = await Promise.all([
    listRooms(), all<User>("users"), clanMembers(), all<Friendship>("friends"), meetings(), recent(["global", "clan:"], 150),
  ]);
  const byId = new Map(users.map((x) => [x.id, x]));

  // review queue: every member's room with a draft
  const owned = rooms.filter((r) => r.ownerId && r.draft);
  const open = openCells(rooms.filter((r) => r.live));
  const queue: QueueItem[] = await Promise.all(
    owned.map(async (r) => {
      const owner = byId.get(r.ownerId!);
      const art = displayArt(r.draft!.art, r.draft!.profile, r.slug);
      return {
        id: r.id, slug: r.slug, status: r.status, reviewNote: r.reviewNote, reviewFix: r.reviewFix ?? [], routes: r.routes ?? {},
        owner: owner ? `${owner.name} · ${owner.email}` : "Unknown",
        profile: r.draft!.profile, art: art.url, signArt: art.sign ? art : null, submittedAt: r.draft!.submittedAt || null,
        placed: r.gx !== null && r.gy !== null ? [r.gx, r.gy] : null, proposed: await proposedCell(r), live: !!r.live,
      } satisfies QueueItem;
    }),
  );
  queue.sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));

  const live = rooms.filter((r) => r.live && r.gx !== null);
  const clanCount = (slug: string) => members.filter((m) => m.slug === slug).length;
  const city = live
    .map((r) => ({
      id: r.id, slug: r.slug, name: r.live!.profile.name, owner: r.ownerId ? byId.get(r.ownerId)?.name ?? "Unknown" : r.live!.profile.owner ?? "—",
      cell: `${r.gx}, ${r.gy}`, votes: r.votes, members: clanCount(r.slug), seeded: !r.ownerId, approvedAt: r.approvedAt,
    }))
    .sort((a, b) => b.votes - a.votes);

  const people = users
    .map((x) => ({
      id: x.id, name: x.name, email: x.email, role: x.role, via: x.via ?? "join", listed: !!x.listingPaidAt, createdAt: x.createdAt,
      lastSeenAt: x.lastSeenAt ?? null, online: isOnline(x),
      clans: members.filter((m) => m.userId === x.id).length, friends: friends.filter((f) => f.status === "accepted" && (f.a === x.id || f.b === x.id)).length,
    }))
    .sort((a, b) => Number(b.online) - Number(a.online) || b.createdAt.localeCompare(a.createdAt));

  const meetingRows = await Promise.all(
    ms.sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 40).map(async (m) => ({
      id: m.id, title: m.title, clan: live.find((r) => r.slug === m.slug)?.live?.profile.name ?? m.slug, host: byId.get(m.hostId)?.name ?? "Unknown",
      status: m.status, startedAt: m.startedAt, endedAt: m.endedAt, people: m.status === "live" ? (await peers(m.id)).length : 0,
    })),
  );

  const today = new Date().toISOString().slice(0, 10);
  const data: BackOfficeData = {
    stats: [
      { label: "people", value: users.length },
      { label: "online now", value: people.filter((p) => p.online).length },
      { label: "companies listed", value: users.filter((x) => x.listingPaidAt).length },
      { label: "buildings in the city", value: live.length },
      { label: "waiting for review", value: queue.filter((q) => q.status === "pending").length },
      { label: "clan memberships", value: members.length },
      { label: "friendships", value: friends.filter((f) => f.status === "accepted").length },
      { label: "messages today", value: chat.filter((m) => m.at.startsWith(today)).length },
      { label: "live meetings", value: ms.filter((m) => m.status === "live").length },
    ],
    queue, open, city, people,
    chat: chat.map((m) => ({ id: m.id, channel: m.channel, user: byId.get(m.userId)?.name ?? "Someone", body: m.body, at: m.at })),
    meetings: meetingRows,
  };
  return <BackOffice data={data} sandbox={sandbox} />;
}
