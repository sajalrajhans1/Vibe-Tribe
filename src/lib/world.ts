import { listRooms, openCells, toPublic } from "./rooms";
import type { PublicRoom } from "./types";

export async function loadWorld() {
  const rooms = await listRooms();
  const pub = rooms.map(toPublic).filter((x): x is PublicRoom => !!x);
  return { rooms: pub, open: openCells(rooms.filter((r) => r.live)) };
}
