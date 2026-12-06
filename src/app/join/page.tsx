import type { Metadata } from "next";
import { redirect } from "next/navigation";
import JoinFlow from "@/components/member/JoinFlow";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Join the tribe — Vibe Tribe" };

export default async function JoinPage() {
  const u = await currentUser();
  if (u && (u.listingPaidAt || u.role === "admin")) redirect("/dashboard");
  // v16.3: accounts are made (and their email confirmed) on the sign-up screen
  if (!u) redirect("/login?mode=signup");
  return <JoinFlow signedIn={u ? { name: u.name, email: u.email } : null} />;
}
