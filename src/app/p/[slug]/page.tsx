import type { Metadata } from "next";
import { notFound } from "next/navigation";
import World from "@/components/world/World";
import { loadWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { rooms } = await loadWorld();
  const r = rooms.find((x) => x.slug === slug);
  if (!r) return { title: "Room not found — Vibe Tribe" };
  return {
    title: `${r.profile.name} — Vibe Tribe`,
    description: r.profile.tagline,
    openGraph: { title: `${r.profile.name} on Vibe Tribe`, description: r.profile.tagline, images: [r.art.url] },
  };
}

export default async function RoomPage({ params }: Props) {
  const { slug } = await params;
  const { rooms, open } = await loadWorld();
  if (!rooms.some((r) => r.slug === slug)) notFound();
  return <World rooms={rooms} openCells={open} initialSlug={slug} />;
}
