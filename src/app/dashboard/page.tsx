import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Dashboard from "@/components/member/Dashboard";
import { currentUser, listKeys } from "@/lib/auth";
import { draftView, myRoom, myRooms, pickProject, startAnotherProject } from "@/lib/drafts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your room — Vibe Tribe" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ new?: string; project?: string }> }) {
  const u = await currentUser();
  if (!u) redirect("/join");
  if (!u.listingPaidAt && u.role !== "admin") redirect("/join");
  const q = await searchParams;
  if (q.new) {
    await startAnotherProject(u);
    redirect("/dashboard");
  }
  if (q.project) {
    await pickProject(u, q.project);
    redirect("/dashboard");
  }
  const r = await myRoom(u);
  const others = (await myRooms(u)).filter((x) => x.id !== r?.id).map((x) => ({ slug: x.slug, name: (x.live ?? x.draft)?.profile.name ?? x.slug, status: x.status, live: !!x.live }));
  const keys = (await listKeys(u.id)).filter((k) => !k.revokedAt).map((k) => ({ id: k.id, prefix: k.prefix, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt }));
  return <Dashboard user={{ name: u.name, email: u.email, admin: u.role === "admin", receipt: u.payment ?? null, viaCode: !u.payment && !!u.listingPaidAt }} initial={r ? draftView(r) : null} initialKeys={keys} others={others} />;
}
