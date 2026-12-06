import World from "@/components/world/World";
import { loadWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

// v17: the city lives at /city ("/" is the landing page); projects keep their /p/<slug> links
export default async function City() {
  const { rooms, open } = await loadWorld();
  return <World rooms={rooms} openCells={open} />;
}
