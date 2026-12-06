// v18: the judges' city. Signing in as a judge (POST /api/auth/judge) moves the browser into its own world (the
// "demo:" namespace in store.ts), which is filled here once: people, clans, friends, votes, threads and chats.
import { createHash } from "crypto";
import type { User } from "./auth";
import { append } from "./chat-store";
import { dmChannel, pairId, type ClanMember, type Friendship } from "./community";
import { listRooms } from "./rooms";
import { all, get, put } from "./store";
import type { Comment, Donation, Scheduled } from "./social";

const VERSION = 1;
/** a stable UUID-shaped id from a name, so the world is the same every time it's built */
const uid = (seed: string) => {
  const h = createHash("sha256").update("vt-judge-world:" + seed).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
export const JUDGE_ID = uid("judge");

const B = { sajal: "builder-sajal", przemek: "builder-przemek", tommy: "builder-tommy", hunter: "builder-hunter", nic: "builder-nic", david: "builder-david", hiel: "builder-hiel" };
const JUDGE_CLANS = ["dollarvibeclub", "b2g-pomodoro", "breezedeploy", "vital"];

// [key, name, avatar, headline, location, bio]
const PEOPLE: [string, string, string, string, string, string][] = [
  ["maya", "Maya Okafor", "av-2", "Product designer", "Lagos, Nigeria", "Designing calm software. Collecting good onboarding flows."],
  ["leo", "Leo Martins", "av-3", "Indie hacker", "Lisbon, Portugal", "Shipping one small app a month."],
  ["aiko", "Aiko Tanaka", "av-4", "Frontend engineer", "Osaka, Japan", "CSS enjoyer. Animations that respect reduced motion."],
  ["sam", "Sam Rivera", "av-6", "Founder, two-person studio", "Austin, TX", "We build tools for small gyms."],
  ["priya", "Priya Nair", "av-7", "ML engineer", "Pune, India", "Speech models and on-device inference."],
  ["jonas", "Jonas Becker", "av-8", "DevOps", "Berlin, Germany", "If it deploys on Friday, I was there."],
  ["chloe", "Chloé Laurent", "av-10", "Content creator", "Lyon, France", "Short videos about building with AI."],
  ["omar", "Omar Haddad", "av-11", "Full-stack developer", "Amman, Jordan", "Next.js, Postgres, coffee."],
  ["ella", "Ella Johansson", "av-13", "Fitness coach", "Gothenburg, Sweden", "Coaching online, testing every fitness app so you don't have to."],
  ["diego", "Diego Fernández", "av-14", "Growth marketer", "Buenos Aires, Argentina", "Ads, landing pages and what actually converts."],
  ["hana", "Hana Kim", "av-15", "Student, CS", "Seoul, South Korea", "Learning by building. Pomodoro devotee."],
  ["tom", "Tom Becker", "av-16", "Agency owner", "Antwerp, Belgium", "WordPress sites for local businesses."],
  ["zara", "Zara Ahmed", "av-1", "Startup ops", "Dubai, UAE", "Running ops for remote teams."],
  ["noah", "Noah Williams", "av-2", "Mobile developer", "Toronto, Canada", "React Native and too many side projects."],
  ["lucia", "Lucía Romero", "av-5", "History teacher", "Valencia, Spain", "Stories make history stick."],
  ["ben", "Ben Carter", "av-9", "Small business owner", "Tampa, FL", "Three locations, one phone line that never sleeps."],
  ["ines", "Inês Costa", "av-12", "UX writer", "Porto, Portugal", "Fewer words, better words."],
  ["arjun", "Arjun Mehta", "av-3", "Video editor", "Mumbai, India", "Cutting product ads for D2C brands."],
  ["kate", "Kate Morgan", "av-6", "Podcaster", "Dublin, Ireland", "Interviews with people who build in public."],
  ["felix", "Felix Wagner", "av-8", "Backend developer", "Vienna, Austria", "Rust at work, TypeScript at night."],
  ["sofia", "Sofia Rossi", "av-10", "Designer", "Milan, Italy", "Brand systems for early startups."],
  ["kwame", "Kwame Mensah", "av-11", "Community manager", "Accra, Ghana", "Making online communities feel like a place."],
];
const P = Object.fromEntries(PEOPLE.map(([k]) => [k, uid(k)])) as Record<string, string>;

// who belongs to which clan (besides the builders, who are members of their own)
const CLANS: Record<string, string[]> = {
  dollarvibeclub: ["maya", "leo", "aiko", "sam", "chloe", "omar", "diego", "hana", "zara", "noah", "kate", "kwame", "felix", "sofia"],
  "b2g-pomodoro": ["hana", "aiko", "ines", "leo", "noah", "priya", "sofia", "maya"],
  breezedeploy: ["jonas", "omar", "felix", "leo", "noah", "sam", "priya", "aiko"],
  vital: ["ella", "sam", "maya", "zara", "diego", "kate", "ben"],
  virivox: ["priya", "felix", "ines", "kate", "jonas"],
  srmedia: ["arjun", "diego", "chloe", "sofia"],
  tommyyipxyz: ["chloe", "kate", "leo", "hana", "omar", "kwame"],
  yiplabs: ["tom", "ben", "zara"],
  colateral: ["omar", "felix", "priya", "noah"],
  "hey-quad": ["ben", "sam", "zara", "diego"],
  vestige: ["lucia", "ines", "hana", "kwame"],
  novafront: ["sofia", "maya", "tom"],
};
const OWNERS: Record<string, string> = {
  srmedia: B.sajal, "b2g-pomodoro": B.sajal, virivox: B.przemek, breezedeploy: B.przemek, dollarvibeclub: B.tommy,
  tommyyipxyz: B.tommy, vital: B.hunter, yiplabs: B.hunter, colateral: B.nic, "hey-quad": B.david, vestige: B.hiel,
};
// upvotes per project (from the members above, the judge's clans and a few passers-by)
const UPVOTES: Record<string, number> = {
  dollarvibeclub: 21, breezedeploy: 19, vital: 17, "b2g-pomodoro": 16, virivox: 14, srmedia: 12, tommyyipxyz: 13,
  colateral: 9, "hey-quad": 10, vestige: 8, yiplabs: 7, novafront: 6,
};

// [project, who, text, minutes ago, replies: [who, text, minutes ago][]]
type Thread = [string, string, string, number, [string, string, number][]];
const THREADS: Thread[] = [
  ["dollarvibeclub", "maya", "The square is such a nice idea. It feels like walking into a room instead of opening a feed.", 2900, [
    [B.tommy, "That was the whole point, thank you! More rooms are coming.", 2850], ["kwame", "Agreed, people actually stay and talk here.", 2700]]],
  ["dollarvibeclub", "leo", "Would love a weekly show-and-tell in the square. Ten minutes each, no slides.", 1500, [
    [B.tommy, "Let's do it. I'll put one on the calendar.", 1440], ["sam", "Count me in.", 1400], ["aiko", "Same here!", 1200]]],
  ["dollarvibeclub", "diego", "Met two people here who are now testing my landing page. Best community I'm in right now.", 380, []],
  ["breezedeploy", "jonas", "Deployed a Next.js app with Postgres from one chat message. Took under two minutes. Very impressed.", 3100, [
    [B.przemek, "Glad it worked smoothly! Postgres is attached automatically, backups too.", 3000], ["omar", "Same experience here, no config files at all.", 2600]]],
  ["breezedeploy", "felix", "Any plans for custom domains on the free plan?", 1700, [
    [B.przemek, "Yes, it's on the list for the next release.", 1650]]],
  ["breezedeploy", "noah", "The deploy logs streaming into chat is a great touch.", 420, []],
  ["vital", "ella", "Finally one app for workouts, food and water. I've moved all my clients over to it.", 2500, [
    [B.hunter, "That means a lot, thank you Ella! Tell me what your clients are missing.", 2440], ["sam", "We're trying it at our gym this week.", 2000]]],
  ["vital", "zara", "The water reminders are gentle in a good way. Not naggy at all.", 900, [[B.hunter, "That took a few tries to get right!", 860]]],
  ["b2g-pomodoro", "hana", "I study with this every day. The painted scenes make 25 minutes go by so fast.", 2200, [
    [B.sajal, "Love hearing that. New scenes are in the works.", 2150], ["ines", "The rain scene is my favourite.", 1800]]],
  ["b2g-pomodoro", "aiko", "Small request: a way to set the long break to 20 minutes?", 640, [[B.sajal, "Good one, adding it.", 600]]],
  ["virivox", "priya", "Runs fully offline and the accuracy is really good. Exactly what I wanted for meeting notes.", 2000, [
    [B.przemek, "Thanks Priya! Everything stays on your machine, that's the promise.", 1950]]],
  ["virivox", "kate", "Using it to draft podcast show notes. Saves me an hour per episode.", 700, []],
  ["srmedia", "arjun", "The ad quality is honestly close to what we shoot in studio.", 1900, [[B.sajal, "Thank you! Happy to do a sample for your brand.", 1860]]],
  ["tommyyipxyz", "chloe", "Your videos on building with AI got me started. Thank you for making them.", 1600, [[B.tommy, "That's the best thing to hear. Keep shipping!", 1550]]],
  ["colateral", "omar", "A shared canvas for AI tools is a great idea. Can teams have private canvases?", 1300, [[B.nic, "Yes, teams can keep canvases private.", 1250]]],
  ["hey-quad", "ben", "The AI receptionist booked four appointments for us last weekend while we were closed.", 1100, [[B.david, "Love it. That's exactly what it's for.", 1060]]],
  ["vestige", "lucia", "My students love listening to the myths on the way home. Great for history class.", 1000, [[B.hiel, "Thank you, more stories are coming every week.", 960]]],
  ["yiplabs", "tom", "Clean work on the sites in the portfolio. Fast, too.", 800, []],
];

// [who, text, minutes ago]
const GLOBAL: [string, string, number][] = [
  ["kwame", "Good morning, city! Who's shipping something today?", 300],
  ["leo", "Pushing a new pricing page in an hour.", 296],
  ["hana", "Studying with B2G Pomodoro, three sessions in.", 290],
  ["jonas", "Just deployed a side project with breezedeploy, smoothest deploy I've had.", 250],
  ["maya", "Anyone up for a quick design review later? Happy to swap feedback.", 200],
  ["aiko", "Me! Send it over when you're ready.", 196],
  [B.tommy, "DollarVibeClub show-and-tell is on the calendar. Come say hi.", 150],
  ["diego", "The new buildings in the city look great.", 120],
  ["omar", "Does anyone know a good Postgres backup setup? Asking for a friend (me).", 80],
  [B.przemek, "breezedeploy does daily backups for you if you want the easy way.", 76],
  ["omar", "Perfect, trying it now.", 74],
  ["chloe", "Recording a video about this city today.", 40],
  ["sam", "Welcome to everyone who joined this week!", 12],
];
const CLAN_CHAT: Record<string, [string, string, number][]> = {
  dollarvibeclub: [
    [B.tommy, "Welcome to the square, everyone. Introduce yourself and what you're building!", 3000],
    ["maya", "Hi all, product designer here, working on an onboarding kit.", 2950],
    ["leo", "Leo, indie hacker. One small app a month.", 2900],
    ["sam", "Sam, we make software for small gyms.", 2700],
    [B.tommy, "Show-and-tell this week, ten minutes each, no slides.", 900],
    ["kwame", "I'll host the chat during it.", 880],
    ["aiko", "Can't wait.", 60],
  ],
  "b2g-pomodoro": [
    [B.sajal, "Welcome! Tell me which scene you focus best in.", 2300],
    ["hana", "The rainy café, every time.", 2250],
    ["ines", "Forest at dusk.", 2100],
    [B.sajal, "A new mountain scene is coming next week.", 500],
    ["noah", "Nice, looking forward to it.", 480],
  ],
  breezedeploy: [
    [B.przemek, "Hi all. Post your deploy questions here, I'm around.", 3200],
    ["jonas", "Is there a way to roll back to the previous deploy?", 1800],
    [B.przemek, "Yes, every deploy is kept. One command to roll back.", 1780],
    ["felix", "Deployed a Rust API today, worked first try.", 700],
    ["omar", "Daily backups are on for my app now, thanks!", 70],
  ],
  vital: [
    [B.hunter, "Welcome to the VITAL community!", 2600],
    ["ella", "Coaching ten clients with it now. The shared food log is a lifesaver.", 2400],
    ["zara", "Week three of hitting my water goal every day.", 1000],
    [B.hunter, "Amazing, keep going!", 980],
    ["ben", "Just joined, setting up my first workout plan.", 150],
  ],
};
// the judge's chats with the builders: [from judge?, text, minutes ago]
const DMS: Record<string, [boolean, string, number][]> = {
  [B.sajal]: [[false, "Hi! Thanks for stopping by the city. Ask me anything about B2G Pomodoro or SR Media.", 600], [true, "Thanks! The painted scenes in B2G Pomodoro are lovely.", 580], [false, "Thank you, glad you like them!", 575]],
  [B.przemek]: [[false, "Hey, welcome! If you want to try breezedeploy, I'm happy to walk you through it.", 700], [true, "Will do, the chat-based deploy is a neat idea.", 690], [false, "Thanks! Let me know how it goes.", 680]],
  [B.tommy]: [[false, "Welcome to DollarVibeClub! Come by the square anytime.", 800], [true, "Thanks Tommy, the square is a great idea.", 790], [false, "Glad you like it! Show-and-tell is this week.", 785]],
  [B.hunter]: [[false, "Hi and welcome! Happy to answer anything about VITAL.", 500], [true, "Thanks! Tracking workouts, food and water together makes a lot of sense.", 490]],
  [B.nic]: [[false, "Hey, thanks for the follow. CoLateral is open for anyone to try.", 400], [true, "Thanks Nic, I'll take a look.", 395]],
  [B.david]: [[false, "Hi! Welcome to the city. Hey Quad is happy to give a demo anytime.", 350]],
  [B.hiel]: [[false, "Welcome! Hope you enjoy the stories on Vestige.", 300], [true, "Thank you, will listen to one tonight.", 290]],
};

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

let building: Promise<void> | null = null;
/** Builds the judges' world once (call inside the demo namespace). Later calls only keep people looking active. */
export function ensureJudgeWorld() {
  building ??= build().finally(() => (building = null));
  return building;
}
async function build() {
  const rooms = await listRooms(); // seeds the projects and the founding builders in this world first
  const meta = await get<{ id: string; version: number }>("meta", "judges");
  const keepAlive = async () => {
    // a few people are always around when a judge looks in
    for (const k of ["maya", "leo", "hana", "omar", "kwame", "aiko"]) {
      const u = await get<User>("users", P[k]);
      if (u) await put("users", { ...u, lastSeenAt: new Date().toISOString() });
    }
    for (const id of [B.tommy, B.przemek]) {
      const u = await get<User>("users", id);
      if (u) await put("users", { ...u, lastSeenAt: new Date().toISOString() });
    }
  };
  if (meta?.version === VERSION) return keepAlive();

  const roomOf = new Map(rooms.map((r) => [r.slug, r]));
  // people
  for (const [i, [k, name, avatar, headline, location, bio]] of PEOPLE.entries()) {
    await put("users", {
      id: P[k], email: `${k}@members.vibetribe.invalid`, name, role: "member", via: "join", listingPaidAt: null,
      createdAt: ago(60 * 24 * (3 + (i % 9))), avatar, headline, bio, location, links: [], emailVerified: true,
      lastSeenAt: ago(5 + i * 37),
    } satisfies User);
  }
  for (const id of Object.values(B)) {
    const u = await get<User>("users", id);
    if (u) await put("users", { ...u, lastSeenAt: ago(30 + Object.values(B).indexOf(id) * 50) });
  }
  await put("users", {
    id: JUDGE_ID, email: "judge@judges.vibetribe.invalid", name: "Judge", role: "member", via: "code",
    listingPaidAt: ago(60 * 24 * 2), createdAt: ago(60 * 24 * 2), avatar: "av-7", headline: "Hackathon judge",
    bio: "Here to explore the city and meet the builders.", location: "", links: [], emailVerified: true, lastSeenAt: ago(0),
  } satisfies User);

  // clans: builders in their own, everyone else as listed, the judge in four
  const join = (slug: string, userId: string, min: number) =>
    put<ClanMember>("clanMembers", { id: `${slug}:${userId}`, slug, userId, joinedAt: ago(min) });
  for (const [slug, owner] of Object.entries(OWNERS)) if (roomOf.has(slug)) await join(slug, owner, 60 * 24 * 6);
  for (const [slug, ks] of Object.entries(CLANS)) {
    if (!roomOf.has(slug)) continue;
    for (const [i, k] of ks.entries()) await join(slug, P[k], 60 * 24 * 5 - i * 97);
  }
  for (const [i, slug] of JUDGE_CLANS.entries()) if (roomOf.has(slug)) await join(slug, JUDGE_ID, 60 * 24 * 2 - i * 30);

  // friends: the judge with every founding builder; the builders with each other; people with each other
  const befriend = (a: string, b: string, min: number, status: Friendship["status"] = "accepted", by = a) => {
    const [x, y] = [a, b].sort();
    return put<Friendship>("friends", { id: pairId(a, b), a: x, b: y, requestedBy: by, status, createdAt: ago(min) });
  };
  for (const [i, id] of Object.values(B).entries()) await befriend(JUDGE_ID, id, 60 * 24 * 2 - i * 20, "accepted", id);
  const bs = Object.values(B);
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) await befriend(bs[i], bs[j], 60 * 24 * 6);
  const keys = PEOPLE.map(([k]) => k);
  for (const [i, k] of keys.entries()) {
    await befriend(P[k], P[keys[(i + 1) % keys.length]], 60 * 24 * 3);
    await befriend(P[k], P[keys[(i + 5) % keys.length]], 60 * 24 * 2);
    await befriend(P[k], bs[i % bs.length], 60 * 24 * 4);
  }
  // two people would like to be the judge's friend
  await befriend(P.maya, JUDGE_ID, 90, "pending", P.maya);
  await befriend(P.kwame, JUDGE_ID, 40, "pending", P.kwame);

  // upvotes: members first, then anyone else
  const everyone = [...keys.map((k) => P[k]), ...bs];
  for (const [slug, n] of Object.entries(UPVOTES)) {
    const r = roomOf.get(slug);
    if (!r) continue;
    const fans = [...(CLANS[slug] ?? []).map((k) => P[k]), ...everyone.filter((id) => id !== OWNERS[slug])];
    for (const id of [...new Set(fans)].slice(0, n)) await put("votes", { id: `${r.id}:${id}`, value: 1 });
  }
  // the judge has upvoted the four projects they follow
  for (const slug of JUDGE_CLANS) {
    const r = roomOf.get(slug);
    if (r) await put("votes", { id: `${r.id}:${JUDGE_ID}`, value: 1 });
  }

  // discussions
  const who = (k: string) => P[k] ?? k;
  for (const [ti, [slug, k, body, min, replies]] of THREADS.entries()) {
    const id = uid(`c-${ti}`);
    await put<Comment>("comments", { id, slug, parentId: null, userId: who(k), body, at: ago(min), up: 3 + ((ti * 7) % 11), down: 0 });
    for (const [ri, [rk, rb, rmin]] of replies.entries())
      await put<Comment>("comments", { id: uid(`c-${ti}-${ri}`), slug, parentId: id, userId: who(rk), body: rb, at: ago(rmin), up: 1 + ((ti + ri) % 5), down: 0 });
  }

  // hearts on the builders' profiles
  // (the four best-known builders are loved by most of the city, which makes them Level 2)
  for (const [i, k] of keys.entries()) {
    const to = new Set([bs[i % bs.length], bs[(i + 3) % bs.length]]);
    if (i % 5 !== 4) for (const id of [B.tommy, B.przemek, B.sajal, B.hunter]) to.add(id);
    for (const id of to) await put("hearts", { id: `${P[k]}:${id}`, from: P[k], to: id, at: ago(60 * 24 - i * 13) });
  }
  await put("hearts", { id: `${JUDGE_ID}:${B.tommy}`, from: JUDGE_ID, to: B.tommy, at: ago(300) });

  // support (test mode)
  const gifts: [string, string, number, string][] = [
    ["dollarvibeclub", "kwame", 10, "For the community!"], ["breezedeploy", "jonas", 15, "Saved me hours."],
    ["vital", "ella", 10, "My clients love it."], ["b2g-pomodoro", "hana", 5, "For the next scene."], ["virivox", "priya", 10, ""],
  ];
  for (const [i, [slug, k, amount, message]] of gifts.entries())
    await put<Donation>("donations", { id: uid(`d-${i}`), slug, userId: P[k], name: PEOPLE.find((p) => p[0] === k)![1], amount, message, at: ago(600 + i * 211), testMode: true });

  // meetings: a show-and-tell coming up, and a VITAL check-in later this week
  const meet = (key: string, slug: string, host: string, title: string, agenda: string, inMin: number, rsvps: string[]) =>
    put<Scheduled>("meetings", {
      id: uid(key), slug, hostId: host, title, agenda, startsAt: ago(-inMin), minutes: 45, rsvps, status: "scheduled", startedAt: ago(-inMin), endedAt: null,
    });
  await meet("m-dvc", "dollarvibeclub", B.tommy, "Show-and-tell", "Ten minutes each, no slides. Show what you shipped this week.", 60 * 26, [B.tommy, P.leo, P.sam, P.aiko, P.kwame, JUDGE_ID]);
  await meet("m-vital", "vital", B.hunter, "Community check-in", "What's working, what's missing, what's next.", 60 * 50, [B.hunter, P.ella, P.zara]);

  // chats (oldest first, so they read in order)
  const msgs: { ch: string; from: string; body: string; min: number }[] = [];
  for (const [k, body, min] of GLOBAL) msgs.push({ ch: "global", from: who(k), body, min });
  for (const [slug, lines] of Object.entries(CLAN_CHAT)) for (const [k, body, min] of lines) msgs.push({ ch: `clan:${slug}`, from: who(k), body, min });
  for (const [bid, lines] of Object.entries(DMS)) for (const [mine, body, min] of lines) msgs.push({ ch: dmChannel(JUDGE_ID, bid), from: mine ? JUDGE_ID : bid, body, min });
  msgs.sort((a, b) => b.min - a.min);
  for (const m of msgs) await append(m.ch, m.from, m.body, ago(m.min));

  await put("meta", { id: "judges", version: VERSION });
}
