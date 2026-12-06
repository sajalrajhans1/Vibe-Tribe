import MANIFEST from "./art-manifest.json";
import type { Profile, RoomArt } from "./types";

// Each brand's building (logo on the roof) and the Tribe Center, from scripts/optimize-sprites.mjs.
const SPRITES = MANIFEST as Record<string, RoomArt>;
const SLUGS = ["srmedia", "virivox", "tommyyipxyz", "breezedeploy", "vital", "colateral", "dollarvibeclub", "b2g-pomodoro", "hey-quad", "yiplabs", "vestige", "novafront"];
export const ART: Record<string, RoomArt> = {
  plaza: SPRITES.plaza,
  ...Object.fromEntries(SLUGS.map((s) => [s, SPRITES[`b-${s}`]])),
};

/** since: the seed version that first added the room (scripts add it once to an existing database). */
type SeedRoom = { slug: string; gx: number; gy: number; votes: number; since?: number; profile: Profile };

// v11: the twelve campuses stand on six mirrored pairs of lots around the Tribe Center; open plots ring the outside.
// Each brand stands on its own campus (scripts/make-lots.mjs BRAND_LOTS; the plate is painted around them).
// nothing hidden behind the Tribe Center.
export const SEED_ROOMS: SeedRoom[] = [
  {
    slug: "srmedia", gx: 7, gy: -1, votes: 0, since: 8,
    profile: {
      name: "SR Media", category: "Video ads", tagline: "Video ads for product brands, without a shoot.",
      story: "SR Media scripts, produces and edits video ads for DTC product brands, vertical and wide, with no shoot needed. Creative only: they make the ads, you run the campaigns.",
      owner: "Sajal Rajhans", location: "Bengaluru, India", audience: "Direct-to-consumer brands that need fresh short video ads", problem: "Ads wear out as audiences tire of them, so brands need new creative all the time.", price: "From $450 for a 3-ad pilot", contact: "https://srmedia.studio/#contact",
      featured: [{ title: "Video ads, 15 to 30 seconds", description: "Product-first, sound-on ads made for social feeds.", url: "https://srmedia.studio/#services" }, { title: "Hook variations", description: "One ad body with several opening seconds, to find the winner.", url: "https://srmedia.studio/#services" }, { title: "Vertical and wide", description: "Every ad delivered in both 9:16 and 16:9.", url: "https://srmedia.studio/#services" }],
      motion: "beacon", ctaLabel: "See the work", ctaUrl: "https://srmedia.studio", accent: "#f2bd2c", logo: "/brands/srmedia/mark.webp",
    },
  },
  {
    slug: "virivox", gx: -1, gy: 7, votes: 0, since: 8,
    profile: {
      name: "ViriVox", category: "Productivity", tagline: "Private voice-to-text that runs on your own computer.",
      story: "Dictate anywhere with Whisper AI running 100% on your machine: free, no cloud, no account and no subscription. Windows, with macOS and Linux in beta.",
      owner: "Przemek", location: "Poland", audience: "Anyone who wants private dictation that stays on their computer", problem: "Typing is slower than talking, and cloud dictation sends your voice to someone else's server.", price: "Free", contact: "support@virivox.net",
      featured: [{ title: "Feedback mode", description: "Talk while pointing at an app and get a plan for coding agents.", url: "https://virivox.net/#features" }, { title: "Meeting transcripts", description: "Timestamped transcripts split by speaker, searchable and exportable.", url: "https://virivox.net/#features" }, { title: "Local writing modes", description: "Fix grammar, change tone or summarise before it pastes.", url: "https://virivox.net/#features" }],
      motion: "signal", ctaLabel: "Try ViriVox", ctaUrl: "https://virivox.net", accent: "#f05a24", logo: "/brands/virivox/mark.webp",
    },
  },
  {
    slug: "breezedeploy", gx: 1, gy: 5, votes: 0,
    profile: {
      name: "breezedeploy", category: "Developer tools", tagline: "Deploy a web app from a chat command.",
      story: "Tell your AI assistant “deploy this” and breezedeploy uploads the folder, builds it and hands back a live HTTPS link. No Dockerfile, no cold starts, managed Postgres when you need it.",
      location: "Belgium", audience: "Builders shipping with AI agents", 
      problem: "Getting a site your AI built online, with HTTPS, a domain and hosting, takes too much setup.",
      featured: [{ title: "Official DVC hackathon host", description: "Every hacker today deploys on breezedeploy.", url: "https://breezedeploy.dev/hackathon/" }, { title: "Deploy from chat", description: "Say “deploy this” in your AI tool and it ships.", url: "https://breezedeploy.dev/#features" }, { title: "Managed Postgres", description: "One click adds a database with backups and DATABASE_URL set.", url: "https://breezedeploy.dev/#features" }],
      price: "From €9 / month", motion: "beacon", ctaLabel: "Deploy an app", ctaUrl: "https://breezedeploy.dev", accent: "#0fb5ae", billboard: "/brands/breezedeploy/board.webp?v=3", logo: "/brands/breezedeploy/mark.webp",
    },
  },
  {
    slug: "colateral", gx: 0, gy: -4, votes: 0,
    profile: {
      name: "CoLateral", category: "AI tools", tagline: "A shared canvas for AI-built tools.",
      story: "A project can end up scattered across notes, files and chats. CoLateral brings them onto one canvas, and its founder builds it live on YouTube, where viewers suggest what to tackle next.",
      owner: "Nic Vandewetering", location: "Ontario, Canada", price: "CA$139 one-time license", stat: "10 licenses sold as of 3 Dec 2026",
      audience: "AI builders and newcomers to vibe coding", problem: "Newcomers need starting points, and AI-built tools need one shared place to be found and used.", contact: "support@colateral.engineering",
      featured: [{ title: "CoLateral Arcade", description: "Twenty browser games built live in CoLateral, free to play.", url: "https://colateralai.com/store/arcade" }, { title: "CoLateral Marketing", description: "A publishing queue across accounts with analytics beside it.", url: "https://colateralai.com/store/content-studio" }, { title: "Watch a build with Nic", description: "Follow a feature from idea to demo on YouTube." }],
      motion: "signal", ctaLabel: "Explore the tools", ctaUrl: "https://colateralai.com", accent: "#2f8cff", billboard: "/brands/colateral/board.webp?v=3", logo: "/brands/colateral/mark.webp",
    },
  },
  {
    slug: "vital", gx: 7, gy: 4, votes: 0,
    profile: {
      name: "VITAL", category: "Health & fitness", tagline: "Track workouts, food and water together.",
      story: "One simple log for training, meals and hydration, so you can see how they affect each other instead of juggling three apps.",
      owner: "Hunter Yip", audience: "People who train and want workouts, meals and water in one log", problem: "Workouts, macros and habits end up spread over several apps.", price: "Free · Pro $9.99 / month", contact: "https://vital-web-sigma.vercel.app/help",
      featured: [{ title: "Exercise progress charts", description: "Estimated one-rep max over time, best set and last session.", url: "https://vital-web-sigma.vercel.app/#tour" }, { title: "Food photo estimates", description: "Calories and macros from a meal photo, reviewed before logging.", url: "https://vital-web-sigma.vercel.app/#nutrition" }, { title: "Free fitness calculators", description: "Five calculators, including one-rep max and macro targets.", url: "https://vital-web-sigma.vercel.app/tools" }],
      motion: "beacon", ctaLabel: "Try VITAL", ctaUrl: "https://vital-web-sigma.vercel.app", accent: "#e0553a", billboard: "/brands/vital/board.webp?v=3", logo: "/brands/vital/mark.webp",
    },
  },
  {
    slug: "novafront", gx: -3, gy: -6, votes: 0,
    profile: {
      name: "NovaFront", category: "Freelance services", tagline: "Portfolio sites and bookings for freelancers.",
      story: "A polished portfolio and a booking calendar in one place, so clients can see your work and book you without the email ping-pong.",
      audience: "Freelancers and independent professionals", problem: "Work, services, bookings and client inquiries are scattered across separate tools.", price: "Free · Pro $9 / month",
      featured: [{ title: "Four starter templates", description: "Starting points for designers, developers and consultants.", url: "https://novafront.cc/examples" }, { title: "Services and bookings", description: "Clients see your services and book time on the same page.", url: "https://novafront.cc/features" }, { title: "Custom domains", description: "Connect a domain you own on paid plans.", url: "https://novafront.cc/pricing" }],
      motion: "signal", ctaLabel: "See NovaFront", ctaUrl: "https://novafront.cc", accent: "#365cf5", billboard: "/brands/novafront/board.webp?v=3", logo: "/brands/novafront/mark.webp",
    },
  },
  {
    slug: "dollarvibeclub", gx: -3, gy: 4, votes: 0,
    profile: {
      name: "DollarVibeClub", category: "Community", tagline: "A virtual square for the Vibe Club community.",
      story: "The home of the Vibe Club: builders hang out, join hackathons and side quests, and earn DVC coins together.",
      motion: "steam", ctaLabel: "Visit the club", ctaUrl: "https://dollarvibeclub.com", accent: "#d9b25f", billboard: "/brands/dollarvibeclub/board.webp?v=3", logo: "/brands/dollarvibeclub/mark.webp",
    },
  },
  {
    slug: "b2g-pomodoro", gx: 5, gy: 1, votes: 0,
    profile: {
      name: "B2G Pomodoro", category: "Productivity", tagline: "A focus timer set in painted scenery.",
      story: "Work in calm 25-minute sprints with a beautiful scene in the background instead of a ticking clock in your face.",
      owner: "Sajal Rajhans", audience: "Students and anyone who wants a calm focus timer on their computer", problem: "Tabs and notifications eat working hours; one quiet screen keeps you on task.", price: "Free · themes $2.99 each",
      featured: [{ title: "Warcry theme", description: "Eight battlefield scenes, a raven companion and a forged dock.", url: "https://b2gpomodoro.me/app/" }, { title: "Rainy Days theme", description: "Eight rainy scenes that follow your day.", url: "https://b2gpomodoro.me/app/" }, { title: "B2G Radio", description: "Live stations in six moods, one tap away.", url: "https://b2gpomodoro.me/#features" }],
      motion: "steam", ctaLabel: "Start focusing", ctaUrl: "https://b2gpomodoro.me", accent: "#f2b84b", billboard: "/brands/b2g-pomodoro/board.webp?v=3", logo: "/brands/b2g-pomodoro/mark.webp",
    },
  },
  {
    slug: "tommyyipxyz", gx: 4, gy: -3, votes: 0,
    profile: {
      name: "TOMMYYIPXYZ", category: "YouTube creator", tagline: "YouTube channel for people building with AI.",
      story: "Watch a build from first prompt to working app, including the fixes that short tutorials skip.",
      owner: "Tommy Yip", location: "Belgium", stat: "305K YouTube subscribers on 3 Dec 2026",
      motion: "signal", ctaLabel: "Watch the channel", ctaUrl: "https://youtube.com/@TOMMYYIPXYZ", accent: "#ff3355", billboard: "/brands/tommyyipxyz/board.webp?v=3", logo: "/brands/tommyyipxyz/mark.webp",
      featured: [
        { title: "Live build replays", description: "Watch a build from scratch.", url: "https://youtube.com/@TOMMYYIPXYZ" },
        { title: "tommyyipxyz.com", description: "Daily stream recaps and the road to $1M.", url: "https://tommyyipxyz.com" },
        { title: "DollarVibeClub", description: "Meet the builder community.", url: "https://dollarvibeclub.com" },
      ],
    },
  },
  {
    slug: "hey-quad", gx: -6, gy: -3, votes: 0,
    profile: {
      name: "Hey Quad", category: "Business phones", tagline: "Business phones with an AI receptionist.",
      story: "Never miss a call: an AI receptionist answers, books and routes callers for your business around the clock.",
      owner: "David Hacker", location: "Tampa Bay, FL", audience: "Small businesses such as dental, HVAC and law offices", problem: "A missed call goes to the next business, and phones, texts and email live in separate products.", price: "Quoted per location", contact: "hello@heyquad.com",
      featured: [{ title: "AI receptionist", description: "Answers calls, books appointments and hands off to people.", url: "https://heyquad.com/ai-receptionist" }, { title: "Shared inbox and CRM", description: "Calls, texts and email in one thread with contacts and tasks.", url: "https://heyquad.com/features#inbox" }, { title: "Business phone system", description: "Number porting, ready-to-use desk phones and apps.", url: "https://heyquad.com/features#phones" }],
      motion: "beacon", ctaLabel: "Meet the receptionist", ctaUrl: "https://heyquad.com", accent: "#b9f34b", billboard: "/brands/hey-quad/board.webp?v=3", logo: "/brands/hey-quad/mark.webp",
    },
  },
  {
    slug: "yiplabs", gx: 4, gy: 7, votes: 0,
    profile: {
      name: "YipLabs.be", category: "Web agency", tagline: "Hunter builds custom WordPress websites.",
      story: "Custom WordPress sites, designed and built by Hunter for businesses that want something better than a template.",
      audience: "Freelancers and small businesses in Belgium", problem: "Small businesses need a clear, well-made site that tells their story.", price: "Quoted per project", stat: "227 websites built as of 6 Dec 2026", contact: "https://yiplabs.be/nl/contact/",
      featured: [{ title: "Banditworks", description: "Festival decor site with a configurator for organisers.", url: "https://banditworks.co.uk/" }, { title: "Koko Café", description: "Booking site for pottery-painting workshops.", url: "https://kokocreatief.nl/" }, { title: "Sankalpa Retreats", description: "Alpine retreat site with stays, dates and activities.", url: "https://sankalpa-retreats.com/" }],
      owner: "Hunter Yip", location: "Belgium", motion: "beacon", ctaLabel: "Get a website", ctaUrl: "https://yiplabs.be", accent: "#0f9b7a", billboard: "/brands/yiplabs/board.webp?v=3", logo: "/brands/yiplabs/mark.webp",
    },
  },
  {
    slug: "vestige", gx: -4, gy: 0, votes: 0,
    profile: {
      name: "Vestige", category: "Education", tagline: "Read or hear stories of history and myth.",
      story: "Short, beautifully told stories from history and mythology that you can read or listen to wherever you are.",
      owner: "Hiel Digital", audience: "Curious readers and listeners who love history, myth and mysteries", problem: "Legend and fact blur together; Vestige labels how well each story is supported.", price: "Free to start", contact: "https://learnvestige.app/support.html",
      featured: [{ title: "The City the Sea Swallowed", description: "A free 10-minute story about a drowned ancient city.", url: "https://learnvestige.app/article/thonis?lang=en" }, { title: "The Antikythera Mechanism", description: "A free 11-minute story about an ancient astronomical machine.", url: "https://learnvestige.app/article/the-antikythera-mechanism?lang=en" }, { title: "Göbekli Tepe Before Cities", description: "A Vestige Plus story about a site older than cities.", url: "https://learnvestige.app/article/gobekli-tepe-before-cities?lang=en" }],
      motion: "steam", ctaLabel: "Start a story", ctaUrl: "https://learnvestige.app", accent: "#c18a36", billboard: "/brands/vestige/board.webp?v=3", logo: "/brands/vestige/mark.webp",
    },
  },
];

// v16.9: the people behind the founding projects, as builder profiles. They are shown, never signed in to: no password,
// made "via join" (so no access code opens them) and an address that can't receive mail. `avatar` is a builder photo
// (public/ui/b-*.webp) or a preset mascot.
export type SeedBuilder = {
  id: string; name: string; avatar: string; headline: string; bio: string; location?: string;
  links: { label: string; url: string }[]; projects: string[];
};
export const SEED_BUILDERS: SeedBuilder[] = [
  {
    id: "builder-sajal", name: "Sajal Rajhans", avatar: "b-sajal", location: "Bengaluru, India",
    headline: "Founder of SR Media · video ads and small useful apps",
    bio: "I run SR Media, a studio that makes fresh short video ads for direct-to-consumer brands, and I build calm little tools like B2G Pomodoro on the side. I also built Vibe Tribe.",
    links: [{ label: "Fiverr", url: "https://www.fiverr.com/phoenixedit4you" }, { label: "SR Media", url: "https://srmedia.studio" }],
    projects: ["srmedia", "b2g-pomodoro"],
  },
  {
    id: "builder-przemek", name: "Przemek", avatar: "b-przemek", location: "Poland",
    headline: "Przemek Builds · web apps, hosting and private dictation",
    bio: "Web app developer who rescues Lovable and Base44 projects and ships his own: ViriVox keeps your dictation on your own computer, and BreezeDeploy puts apps online without the DevOps.",
    links: [{ label: "Fiverr", url: "https://www.fiverr.com/przemekzur" }],
    projects: ["virivox", "breezedeploy"],
  },
  {
    id: "builder-tommy", name: "Tommy Yip", avatar: "b-tommy", location: "Belgium",
    headline: "25+ years in agency web and digital marketing",
    bio: "Runs Dollar Vibe Club and the TOMMYYIPXYZ YouTube channel, teaching people to build and grow online with AI, one small project at a time.",
    links: [{ label: "Fiverr", url: "https://www.fiverr.com/tommyyipxyz" }, { label: "Dollar Vibe Club", url: "https://dollarvibeclub.com" }],
    projects: ["dollarvibeclub", "tommyyipxyz"],
  },
  {
    id: "builder-hunter", name: "Hunter Yip", avatar: "b-hunter", location: "Belgium",
    headline: "Websites, web app MVPs and AI search audits",
    bio: "Also known as Yin-Ti. Builds WordPress sites and app MVPs at YipLabs, and VITAL, one log for workouts, meals and water.",
    links: [{ label: "Fiverr", url: "https://www.fiverr.com/hunteryip" }, { label: "YipLabs", url: "https://yiplabs.be" }],
    projects: ["vital", "yiplabs"],
  },
  {
    id: "builder-nic", name: "Nic Vandewetering", avatar: "av-5", location: "Ontario, Canada",
    headline: "Maker of CoLateral",
    bio: "Builds CoLateral, desktop software sold as a one-time licence.",
    links: [], projects: ["colateral"],
  },
  {
    id: "builder-david", name: "David Hacker", avatar: "av-9", location: "Tampa Bay, FL",
    headline: "Maker of Hey Quad",
    bio: "Builds Hey Quad, so small businesses never miss a call, text or email again.",
    links: [], projects: ["hey-quad"],
  },
  {
    id: "builder-hiel", name: "Hiel Digital", avatar: "av-12",
    headline: "Maker of Vestige",
    bio: "The studio behind Vestige: history, myth and mysteries, labelled by how well each story is supported.",
    links: [], projects: ["vestige"],
  },
];
