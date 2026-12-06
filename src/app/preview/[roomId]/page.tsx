import type { Metadata } from "next";
import { notFound } from "next/navigation";
import World from "@/components/world/World";
import { currentUser } from "@/lib/auth";
import { proposedCell } from "@/lib/drafts";
import { listRooms, openCells, roomById, toPublic } from "@/lib/rooms";
import type { PublicRoom } from "@/lib/types";
import { displayArt } from "@/lib/starter";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Draft preview — Vibe Tribe", robots: { index: false } };

/** The city with a member's private draft placed on the cell it would take. Owner and admins only. */
export default async function PreviewPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  const [u, r] = await Promise.all([currentUser(), roomById(roomId)]);
  if (!u || !r || (r.ownerId !== u.id && u.role !== "admin")) notFound();
  const version = r.draft ?? r.live;
  const cell = await proposedCell(r);
  const all = await listRooms();
  const others = all.filter((x) => x.id !== r.id);
  const rooms = others.map(toPublic).filter((x): x is PublicRoom => !!x);
  if (version && cell) {
    rooms.push({ slug: r.slug, gx: cell[0], gy: cell[1], profile: version.profile, art: displayArt(version.art, version.profile, r.slug), votes: r.votes, approvedAt: null, isNew: true });
  }
  const live = [...others.filter((x) => x.live), { gx: cell?.[0] ?? null, gy: cell?.[1] ?? null }];
  return (
    <>
      <World rooms={rooms} openCells={openCells(live)} initialSlug={version && cell ? r.slug : undefined} peek />
      <div
        style={{
          position: "fixed", top: 60, left: 12, zIndex: 50, pointerEvents: "none",
          padding: "6px 14px", borderRadius: 999, background: "#14212a", color: "#fff", font: "650 13px/1.2 var(--font-sans)",
          boxShadow: "0 6px 18px rgba(0,0,0,.2)", whiteSpace: "nowrap",
        }}
      >
        Draft preview · only you and the admins see this
      </div>
    </>
  );
}
