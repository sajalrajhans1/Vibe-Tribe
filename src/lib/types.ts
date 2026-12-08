export type RoomArt = {
  url: string;
  w: number; // png size
  h: number;
  left: number; // slab left/right extreme x in png pixels
  right: number;
  cornerY: number; // y of the slab's left/right corners in png pixels
  topY?: number; // y of the top surface's left/right corners (plots and podiums), in png pixels
  // v2 sprites (scripts/optimize-sprites.mjs): files are `${base}-${width}.{avif,webp}?v=${v}`
  base?: string;
  widths?: number[];
  v?: string;
  sy?: number; // vertical scale that puts the art's footprint on the 2:1 grid
  fill?: number; // footprint width relative to the cell(s)
  mainframe?: { x: number; y: number }; // mainframe screen, in art pixels
  interior?: string; // base path of the interior cutaway
  plinth?: number; // height of the plinth face, in art pixels (vote slabs)
  // v14 starter buildings: the rooftop sign panel's top-left, top-right and bottom-left corners, in art pixels
  sign?: { x0: number; y0: number; x1: number; y1: number; x2: number; y2: number };
};

export type Profile = {
  name: string;
  tagline: string;
  story: string;
  owner?: string;
  location?: string;
  category: string;
  audience?: string;
  problem?: string;
  price?: string;
  stat?: string; // a dated user/sales count, e.g. "305K YouTube subscribers on 3 Dec 2026"
  ctaLabel: string;
  ctaUrl: string;
  contact?: string;
  featured?: { title: string; description: string; url?: string }[];
  accent?: string; // hex colour used for the room's glow and card
  onAir?: boolean; // shows the animated ON AIR sign
  billboard?: string; // image shown on the room's roadside billboard (e.g. a landing-page screenshot)
  logo?: string; // small brand mark for the billboard header
  shot?: string; // v16.9: a screenshot of the project's landing page (its hero), the cover on cards and the project page
  // v14: dated news shown in the profile's Updates tab, newest first
  updates?: { date: string; text: string }[];
  // v14 (brief p8, motion bonus): a light effect drawn over the building in CSS/SVG
  motion?: Motion;
};

export const MOTIONS = ["beacon", "signal", "steam", "none"] as const;
export type Motion = (typeof MOTIONS)[number];
/** What each motion looks like, for the brief, the MCP tool and the dashboard. */
export const MOTION_HELP: Record<Motion, string> = {
  beacon: "a rooftop light that blinks and sends out a ring",
  signal: "three soft dots pulsing over the roof",
  steam: "soft puffs drifting up from the roof",
  none: "no effect",
};

export const FIX_PARTS = ["logo", "banner", "building", "details"] as const;
export type FixPart = (typeof FIX_PARTS)[number];
export type RoomStatus = "draft" | "pending" | "approved" | "rejected";
export type DraftSource = "mcp" | "api" | "pdf" | "upload";

export type Room = {
  id: string;
  slug: string;
  ownerId: string | null;
  gx: number | null; // grid cell; null until an admin places it
  gy: number | null;
  status: RoomStatus; // status of the latest submission
  live: { profile: Profile; art: RoomArt } | null; // last approved version (what visitors see)
  draft: { profile: Profile; art: RoomArt; source: string; submittedAt: string } | null;
  reviewNote: string | null;
  // v18: the parts an admin asked to change when sending it back (logo, banner, building, details)
  reviewFix?: FixPart[];
  // when each of the four routes last touched the draft (a real authenticated call, never a click)
  routes?: Partial<Record<DraftSource, string>>;
  revisions?: { source: DraftSource; at: string }[];
  votes: number; // net votes
  createdAt: string;
  approvedAt: string | null;
};

export type PublicRoom = {
  slug: string;
  gx: number;
  gy: number;
  profile: Profile;
  art: RoomArt;
  votes: number;
  approvedAt: string | null;
  isNew: boolean;
};
