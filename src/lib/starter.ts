// v14: starter buildings. A member whose agent sends no building art of its own still gets a real building in the
// city's painted style, chosen from their category, with their logo (or a monogram) on its rooftop sign.
// The sprites (s-<type>) come from Skycastle (design/ASSETS.md S01-S10); scripts/optimize-sprites.mjs measures
// each one's cyan sign panel into `sign`.
import MANIFEST from "./art-manifest.json";
import type { Profile, RoomArt } from "./types";

const ART = MANIFEST as Record<string, RoomArt>;

// most specific first; the first type whose words appear in the category, tagline or story wins
const TYPES: [string, RegExp][] = [
  // v18.4 presets
  ["clinic", /(clinic|medical|doctor|patient|pharma|therapy|mental health|healthcare|hospital|dental)/i],
  ["travel", /(travel|hotel|trip|tour|booking|hospitality|vacation|holiday|airbnb|flight)/i],
  ["lab", /(biotech|lab|research|science|scientif|chemistry|genom|deep tech|quantum)/i],
  ["eco", /(climate|sustainab|eco|green|garden|plant|agri|farm|solar|recycl|nature|carbon)/i],
  ["music", /(music|band|concert|song|artist|dj|beats|label|nightlife|festival)/i],
  ["home", /(real estate|property|home|house|rent|interior|furniture|parent|family|mortgage)/i],
  ["logistics", /(deliver|logistic|shipping|courier|parcel|supply chain|warehouse|freight)/i],
  ["cowork", /(communit|social|cowork|club|network|meetup|forum|friends|chat)/i],
  ["cafe", /\b(caf[eé]|coffee|food|restaurant|bak(e|ery)|drink|tea|kitchen|recipe|chef)/i],
  ["gym", /\b(fitness|gym|health|wellness|workout|yoga|sport|nutrition|medical|clinic|therapy|meditat)/i],
  ["studio", /\b(video|youtube|podcast|media|creator|film|music|audio|stream|photo|record|voice|channel)/i],
  ["academy", /\b(educat|course|learn|school|teach|tutor|book|history|story|stories|writing|academy|library|myth)/i],
  ["finance", /\b(financ|fintech|bank|invest|account|legal|law|consult|insur|real estate|crypto|payment|tax)/i],
  ["shop", /\b(shop|store|retail|e-?commerce|fashion|merch|boutique|market|product|brand|goods)/i],
  ["agency", /\b(design|agency|marketing|creative|branding|freelanc|portfolio|studio|art|wordpress|website)/i],
  ["arcade", /\b(game|gaming|arcade|play|esport|fun|toy|entertain)/i],
  ["workshop", /\b(hardware|maker|robot|3d print|electronic|iot|engineer|build|craft|manufactur)/i],
  ["tech", /\b(software|saas|ai|app|developer|dev|tech|platform|tool|api|cloud|data|web|code|automation|startup)/i],
];
export const STARTER_TYPES = TYPES.map(([t]) => t);

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The starter building for a profile: by its category (then tagline and story), else by its slug. */
export function starterFor(profile: Pick<Profile, "category" | "tagline" | "story">, slug: string): RoomArt | null {
  const have = TYPES.filter(([t]) => ART[`s-${t}`]);
  if (!have.length) return null;
  for (const text of [profile.category, profile.tagline, profile.story])
    for (const [t, re] of have) if (text && re.test(text)) return ART[`s-${t}`];
  return ART[`s-${have[hash(slug) % have.length][0]}`];
}

/** Art that is only a placeholder (the empty starter plot or a starter building), so the starter may replace it. */
/** What a room shows: its own art, or the starter building for it while it has none of its own. */
// v18.4: a starter building the member (or their agent) picked from the presets stays; only the empty plot is swapped
export const displayArt = (art: RoomArt, profile: Profile, slug: string) => (art.base?.startsWith("/sprites/plot-c") ? starterFor(profile, slug) ?? art : art);

export const isPlaceholder = (art: RoomArt | null | undefined) =>
  !art || !!art.base?.startsWith("/sprites/plot-c") || !!art.base?.startsWith("/sprites/s-");
