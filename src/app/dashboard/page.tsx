import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Dashboard from "@/components/member/Dashboard";
import { currentUser, listKeys } from "@/lib/auth";
import { draftView, myRoom } from "@/lib/drafts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your room — Vibe Tribe" };

export default async function DashboardPage() {
  const u = await currentUser();
  if (!u) redirect("/join");
  if (!u.listingPaidAt && u.role !== "admin") redirect("/join");
  const r = await myRoom(u);
  const keys = (await listKeys(u.id)).filter((k) => !k.revokedAt).map((k) => ({ id: k.id, prefix: k.prefix, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt }));
  return <Dashboard user={{ name: u.name, email: u.email, admin: u.role === "admin", receipt: u.payment ?? null, viaCode: !u.payment && !!u.listingPaidAt }} initial={r ? draftView(r) : null} initialKeys={keys} />;
}
