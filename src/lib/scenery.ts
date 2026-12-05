import type { RoomArt } from "./types";

// Ambient city blocks that fill every free cell of the world (not members; not clickable).
// Pre-muted WebPs so member rooms stand out. Anchors from scripts/process-room.mjs (cut-out pixel space).
const s = (name: string, w: number, h: number, right: number, cornerY: number): RoomArt => ({
  url: `/scenery/${name}.webp?v=1`, w, h, left: 0, right, cornerY,
});

export const SCENERY: RoomArt[] = [
  s("park", 911, 730, 910, 296),
  s("townhouses", 913, 734, 912, 338),
  s("office", 913, 841, 912, 447),
  s("grove", 912, 799, 911, 405),
  s("cafes", 912, 803, 911, 410),
  s("apartments", 913, 855, 912, 460),
  s("sports", 912, 793, 911, 400),
  s("canal", 967, 737, 966, 247),
];
