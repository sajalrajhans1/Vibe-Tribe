import { Inter } from "next/font/google";
import Landing, { type LandingBuilder } from "@/components/landing/Landing";
import { currentUser, type User } from "@/lib/auth";
import { avatarUrl } from "@/lib/avatars";
import { SEED_BUILDERS } from "@/lib/seed";
import { all } from "@/lib/store";
import { loadWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

// v17: the landing page's own typeface, like the inspiration (the app keeps Nunito); loaded on this page only
const inter = Inter({ variable: "--font-landing", subsets: ["latin"], display: "swap" });

/** v17: the front door. The city itself lives at /city. */
export default async function Home() {
  const [{ rooms, open }, users, me] = await Promise.all([loadWorld(), all<User>("users"), currentUser()]);
  const names = new Map(rooms.map((r) => [r.slug, r.profile.name]));
  const builders: LandingBuilder[] = SEED_BUILDERS.map((b) => ({
    name: b.name,
    avatar: avatarUrl({ id: b.id, avatar: b.avatar }),
    projects: b.projects.map((p) => names.get(p)).filter((x): x is string => !!x),
  }));
  const people = users.filter((u) => u.emailVerified !== false).length;
  return (
    <Landing rooms={rooms} open={open} builders={builders} signedIn={!!me} font={inter.variable}
      counts={{ projects: rooms.length, builders: people }} />
  );
}
