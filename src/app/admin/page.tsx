import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminQueue, { type QueueItem } from "@/components/member/AdminQueue";
import { currentUser, type User } from "@/lib/auth";
import { proposedCell } from "@/lib/drafts";
import { displayArt } from "@/lib/starter";
import { listRooms, openCells } from "@/lib/rooms";
import { all } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review queue — Vibe Tribe" };

const ORDER = { pending: 0, rejected: 1, draft: 2, approved: 3 } as Record<string, number>;

export default async function AdminPage() {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role !== "admin") redirect("/dashboard");
  const [rooms, users] = await Promise.all([listRooms(), all<User>("users")]);
  const owned = rooms.filter((r) => r.ownerId && r.draft);
  const open = openCells(rooms.filter((r) => r.live));
  const items: QueueItem[] = await Promise.all(
    owned.map(async (r) => {
      const owner = users.find((x) => x.id === r.ownerId);
      const art = displayArt(r.draft!.art, r.draft!.profile, r.slug);
      return {
        id: r.id, slug: r.slug, status: r.status, reviewNote: r.reviewNote, routes: r.routes ?? {},
        owner: owner ? `${owner.name} · ${owner.email}` : "Unknown",
        profile: r.draft!.profile, art: art.url, signArt: art.sign ? art : null, submittedAt: r.draft!.submittedAt || null,
        placed: r.gx !== null && r.gy !== null ? [r.gx, r.gy] : null, proposed: await proposedCell(r), live: !!r.live,
      } satisfies QueueItem;
    }),
  );
  items.sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || (b.submittedAt ?? "").localeCompare(a.submittedAt ?? ""));
  return <AdminQueue items={items} open={open} />;
}
