export type RoomArt = {
  url: string;
  w: number; // png size
  h: number;
  left: number; // slab left/right extreme x in png pixels
  right: number;
  cornerY: number; // y of the slab's left/right corners in png pixels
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
};

export type RoomStatus = "draft" | "pending" | "approved" | "rejected";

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
