import type { Profile, RoomArt } from "./types";

// Measured by scripts/process-room.mjs (transparent PNG size + slab anchors).
export const ART: Record<string, RoomArt> = {
  plaza: { url: "/rooms/plaza.webp?v=3", w: 968, h: 857, left: 0, right: 967, cornerY: 468 },
  tommyyipxyz: { url: "/rooms/tommyyipxyz.webp?v=3", w: 934, h: 846, left: 0, right: 933, cornerY: 487 },
  breezedeploy: { url: "/rooms/breezedeploy.webp?v=3", w: 912, h: 730, left: 0, right: 911, cornerY: 338 },
  vital: { url: "/rooms/vital.webp?v=3", w: 936, h: 848, left: 0, right: 936, cornerY: 487 },
  colateral: { url: "/rooms/colateral.webp?v=3", w: 933, h: 845, left: 0, right: 933, cornerY: 485 },
  dollarvibeclub: { url: "/rooms/dollarvibeclub.webp?v=3", w: 930, h: 846, left: 0, right: 930, cornerY: 540 },
  "b2g-pomodoro": { url: "/rooms/b2g-pomodoro.webp?v=3", w: 936, h: 846, left: 0, right: 936, cornerY: 495 },
  "hey-quad": { url: "/rooms/hey-quad.webp?v=3", w: 934, h: 858, left: 0, right: 933, cornerY: 500 },
  yiplabs: { url: "/rooms/yiplabs.webp?v=3", w: 935, h: 846, left: 0, right: 935, cornerY: 540 },
  vestige: { url: "/rooms/vestige.webp?v=3", w: 935, h: 845, left: 0, right: 934, cornerY: 483 },
  novafront: { url: "/rooms/novafront.webp?v=3", w: 935, h: 845, left: 0, right: 935, cornerY: 488 },
};

type SeedRoom = { slug: string; gx: number; gy: number; votes: number; profile: Profile };

// Layout follows the brief's square map: 8 rooms share an edge with the 2×2 plaza
// (cells 0..1 × 0..1), YipLabs.be joins the lower edge, Vestige sits above
// breezedeploy and VITAL.
export const SEED_ROOMS: SeedRoom[] = [
  {
    slug: "breezedeploy", gx: -1, gy: 0, votes: 14,
    profile: {
      name: "breezedeploy", category: "Developer tools", tagline: "Deploy a web app from a chat command.",
      story: "Tell your AI assistant “deploy this” and breezedeploy uploads the folder, builds it and hands back a live HTTPS link. No Dockerfile, no cold starts, managed Postgres when you need it.",
      location: "Belgium", audience: "Builders shipping with AI agents", problem: "Getting from a working prototype to a live URL takes too many steps.",
      price: "From €9 / month", ctaLabel: "Deploy an app", ctaUrl: "https://breezedeploy.dev", accent: "#0fb5ae", billboard: "/brands/breezedeploy/board.webp?v=3",
      featured: [{ title: "Official DVC hackathon host", description: "Every hacker today deploys on breezedeploy.", url: "https://breezedeploy.dev/hackathon/" }],
    },
  },
  {
    slug: "colateral", gx: -1, gy: 1, votes: 9,
    profile: {
      name: "CoLateral", category: "AI tools", tagline: "A shared canvas for AI-built tools.",
      story: "A project can end up scattered across notes, files and chats. CoLateral brings them onto one canvas, and its founder builds it live on YouTube, where viewers suggest what to tackle next.",
      owner: "Nic Vandewetering", location: "Ontario, Canada", price: "CA$139 one-time license", stat: "10 licenses sold as of 3 Dec 2026",
      ctaLabel: "Explore the tools", ctaUrl: "https://colateralai.com", accent: "#2f8cff", billboard: "/brands/colateral/board.webp?v=3",
      featured: [{ title: "Watch a build with Nic", description: "Follow a feature from idea to demo." }],
    },
  },
  {
    slug: "vital", gx: 0, gy: -1, votes: 6,
    profile: {
      name: "VITAL", category: "Health & fitness", tagline: "Track workouts, food and water together.",
      story: "One simple log for training, meals and hydration, so you can see how they affect each other instead of juggling three apps.",
      ctaLabel: "Try VITAL", ctaUrl: "https://vital-web-sigma.vercel.app", accent: "#e0553a", billboard: "/brands/vital/board.webp?v=3",
    },
  },
  {
    slug: "novafront", gx: 1, gy: -1, votes: 4,
    profile: {
      name: "NovaFront", category: "Freelance services", tagline: "Portfolio sites and bookings for freelancers.",
      story: "A polished portfolio and a booking calendar in one place, so clients can see your work and book you without the email ping-pong.",
      ctaLabel: "See NovaFront", ctaUrl: "https://novafront.cc", accent: "#365cf5", billboard: "/brands/novafront/board.webp?v=3",
    },
  },
  {
    slug: "dollarvibeclub", gx: 2, gy: 0, votes: 18,
    profile: {
      name: "DollarVibeClub", category: "Community", tagline: "A virtual square for the Vibe Club community.",
      story: "The home of the Vibe Club: builders hang out, join hackathons and side quests, and earn DVC coins together.",
      ctaLabel: "Visit the club", ctaUrl: "https://dollarvibeclub.com", accent: "#d9b25f", billboard: "/brands/dollarvibeclub/board.webp?v=3",
    },
  },
  {
    slug: "b2g-pomodoro", gx: 2, gy: 1, votes: 7,
    profile: {
      name: "B2G Pomodoro", category: "Productivity", tagline: "A focus timer set in painted scenery.",
      story: "Work in calm 25-minute sprints with a beautiful scene in the background instead of a ticking clock in your face.",
      ctaLabel: "Start focusing", ctaUrl: "https://b2gpomodoro.me", accent: "#f2b84b", billboard: "/brands/b2g-pomodoro/board.webp?v=3",
    },
  },
  {
    slug: "tommyyipxyz", gx: 1, gy: 2, votes: 21,
    profile: {
      name: "TOMMYYIPXYZ", category: "YouTube creator", tagline: "YouTube channel for people building with AI.",
      story: "Watch a build from first prompt to working app, including the fixes that short tutorials skip.",
      owner: "Tommy", location: "Belgium", stat: "305K YouTube subscribers on 3 Dec 2026",
      ctaLabel: "Watch the channel", ctaUrl: "https://youtube.com/@TOMMYYIPXYZ", accent: "#ff3355", billboard: "/brands/tommyyipxyz/board.webp?v=3", onAir: true,
      featured: [
        { title: "Live build replays", description: "Watch a build from scratch.", url: "https://youtube.com/@TOMMYYIPXYZ" },
        { title: "DollarVibeClub", description: "Meet the builder community.", url: "https://dollarvibeclub.com" },
      ],
    },
  },
  {
    slug: "hey-quad", gx: 0, gy: 2, votes: 5,
    profile: {
      name: "Hey Quad", category: "Business phones", tagline: "Business phones with an AI receptionist.",
      story: "Never miss a call: an AI receptionist answers, books and routes callers for your business around the clock.",
      ctaLabel: "Meet the receptionist", ctaUrl: "https://heyquad.com", accent: "#b9f34b", billboard: "/brands/hey-quad/board.webp?v=3",
    },
  },
  {
    slug: "yiplabs", gx: 2, gy: 2, votes: 3,
    profile: {
      name: "YipLabs.be", category: "Web agency", tagline: "Hunter builds custom WordPress websites.",
      story: "Custom WordPress sites, designed and built by Hunter for businesses that want something better than a template.",
      owner: "Hunter", location: "Belgium", ctaLabel: "Get a website", ctaUrl: "https://yiplabs.be", accent: "#0f9b7a", billboard: "/brands/yiplabs/board.webp?v=3",
    },
  },
  {
    slug: "vestige", gx: -1, gy: -1, votes: 8,
    profile: {
      name: "Vestige", category: "Education", tagline: "Read or hear stories of history and myth.",
      story: "Short, beautifully told stories from history and mythology that you can read or listen to wherever you are.",
      ctaLabel: "Start a story", ctaUrl: "https://learnvestige.app", accent: "#c18a36", billboard: "/brands/vestige/board.webp?v=3",
    },
  },
];
