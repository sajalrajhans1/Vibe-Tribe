// v18.4: ready-made picks for a project: starter buildings (each with a rooftop sign that shows the logo), logos and
// banners. The Add Project wizard shows them as pickers ("Manual"), and an AI agent picks from them over MCP
// ("Automatic") from what the member tells it. The member can change any of them later.
import MANIFEST from "./art-manifest.json";
import type { RoomArt } from "./types";

const ART = MANIFEST as Record<string, RoomArt>;

export const BUILDING_PRESETS: { id: string; label: string; fits: string }[] = [
  { id: "tech", label: "Tech office", fits: "software, SaaS, AI, apps, developer tools, startups" },
  { id: "studio", label: "Creator studio", fits: "video, YouTube, podcasts, media, photography, streaming" },
  { id: "shop", label: "Corner shop", fits: "e-commerce, retail, fashion, merch, products" },
  { id: "cafe", label: "Café", fits: "food, coffee, restaurants, recipes, drinks" },
  { id: "gym", label: "Fitness centre", fits: "fitness, sport, wellness, yoga, nutrition" },
  { id: "agency", label: "Design agency", fits: "design, marketing, branding, freelancers, portfolios" },
  { id: "academy", label: "Academy", fits: "education, courses, books, writing, tutoring" },
  { id: "finance", label: "Finance house", fits: "fintech, banking, investing, legal, consulting, insurance" },
  { id: "arcade", label: "Arcade", fits: "games, esports, entertainment, toys, fun apps" },
  { id: "workshop", label: "Maker workshop", fits: "hardware, robotics, 3D printing, crafts, engineering" },
  { id: "travel", label: "Boutique hotel", fits: "travel, hospitality, booking, tourism, events" },
  { id: "lab", label: "Science lab", fits: "biotech, research, science, data science, deep tech" },
  { id: "eco", label: "Greenhouse", fits: "climate, sustainability, gardening, agriculture, nature" },
  { id: "music", label: "Music hall", fits: "music, artists, concerts, audio tools, nightlife" },
  { id: "home", label: "Family home", fits: "real estate, home services, family, parenting, interiors" },
  { id: "cowork", label: "Community hub", fits: "communities, social apps, coworking, clubs, networking" },
  { id: "logistics", label: "Delivery depot", fits: "delivery, logistics, shipping, marketplaces, supply chain" },
  { id: "clinic", label: "Health clinic", fits: "health care, medical, therapy, mental health, pharmacy" },
].filter((b) => ART[`s-${b.id}`]);

export const LOGO_PRESETS: { id: string; url: string; looks: string }[] = [
  ["leaf with a sparkle, mint green", "eco, health, growth, fresh"],
  ["ocean wave in a circle, blue", "travel, water, calm, flow"],
  ["stacked layers, violet", "platforms, software, tools, data"],
  ["sun with rays, amber", "energy, mornings, positivity, outdoors"],
  ["rocket, coral", "startups, launches, speed, ambition"],
  ["infinity loop, teal", "automation, loops, subscriptions, community"],
  ["heart in a chat bubble, pink", "social, dating, care, community chat"],
  ["lightning bolt in a square, indigo", "fast tools, power, gaming, productivity"],
].map(([looks, fits], i) => ({ id: `logo-${i + 1}`, url: `/ui/logo-${i + 1}.webp`, looks: `${looks} (good for ${fits})` }));

export const BANNER_PRESETS: { id: string; looks: string }[] = [
  { id: "banner-1", looks: "soft mint glass waves: calm, clean, health, eco" },
  { id: "banner-2", looks: "golden city skyline at sunrise: business, ambition, cities" },
  { id: "banner-3", looks: "lilac and peach glass curves: creative, design, beauty" },
  { id: "banner-4", looks: "green aurora over a night sky: tech, AI, gaming, night" },
  { id: "banner-5", looks: "warm desert and terracotta layers: travel, food, crafts" },
  { id: "banner-6", looks: "light blue sky with soft light: friendly, simple, education" },
];

export const buildingArt = (id: string) => (BUILDING_PRESETS.some((b) => b.id === id) ? ART[`s-${id}`] : null);
export const presetBuildingOf = (art: RoomArt | null | undefined) => art?.base?.match(/^\/sprites\/s-([a-z]+)$/)?.[1] ?? null;
export const logoUrl = (id: string) => LOGO_PRESETS.find((l) => l.id === id)?.url ?? null;

/** What an agent sees from get_presets. */
export const presetsForAgents = () => ({
  how: "Pick one building that best fits what the project does, one banner that matches its mood, and (only if the member has no logo) one logo. Save them with choose_presets.",
  buildings: BUILDING_PRESETS.map((b) => ({ id: b.id, name: b.label, good_for: b.fits })),
  logos: LOGO_PRESETS.map((l) => ({ id: l.id, looks: l.looks })),
  banners: BANNER_PRESETS.map((b) => ({ id: b.id, looks: b.looks })),
});
