import World from "@/components/world/World";
import { loadWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { rooms, open } = await loadWorld();
  return <World rooms={rooms} openCells={open} />;
}
