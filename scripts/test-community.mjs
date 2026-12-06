// v15: acceptance test for the community layer against a running local server: free accounts with passwords,
// clans (open join, members-only chat), friends and direct messages, the global chat, and meetings (owner/admin
// hosts, members join, signals reach only their addressee, the host ends it). Usage: node scripts/test-community.mjs [base]
const B = process.argv[2] ?? "http://localhost:3000";
if (!/localhost|127\.0\.0\.1|192\.168\./.test(B)) throw new Error("local servers only (uses the dev admin code)");

let fails = 0;
const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) fails++; };

async function call(path, { jar, method = "GET", body } = {}) {
  const headers = {};
  if (body) headers["content-type"] = "application/json";
  if (jar?.c) headers.cookie = jar.c;
  const r = await fetch(B + path, { method, headers, body: body && JSON.stringify(body), redirect: "manual" });
  const set = r.headers.getSetCookie?.() ?? [];
  if (jar && set.length) jar.c = set.map((s) => s.split(";")[0]).join("; ");
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const stamp = Date.now().toString(36);
const pw = `pw-${stamp}-local`; // a throwaway password for this run's local test accounts
const ana = {}, ben = {}, admin = {}, stranger = {};

// free accounts with a password; signing back in
ok((await call("/api/auth/join", { jar: ana, method: "POST", body: { name: `Ana ${stamp}`, email: `ana-${stamp}@example.com`, password: pw } })).status === 200, "a free account can be made with a password");
ok((await call("/api/auth/join", { jar: ben, method: "POST", body: { name: `Ben ${stamp}`, email: `ben-${stamp}@example.com`, password: pw } })).status === 200, "a second free account");
ok((await call("/api/auth/join", { method: "POST", body: { name: "Short", email: `short-${stamp}@example.com`, password: "123" } })).status === 400, "a password under 8 characters is refused");
const again = {};
ok((await call("/api/auth/password", { jar: again, method: "POST", body: { email: `ana-${stamp}@example.com`, password: pw } })).status === 200, "the password signs back in");
ok((await call("/api/auth/password", { method: "POST", body: { email: `ana-${stamp}@example.com`, password: "wrong-password" } })).status === 401, "a wrong password is refused");
const st = await call("/api/community", { jar: again });
ok(st.body.me?.name === `Ana ${stamp}` && !st.body.me?.listed, "signed back in as Ana, a free (unlisted) account");
const anaId = st.body.me.id;
const benId = (await call("/api/community", { jar: ben })).body.me.id;

// clans: every company in the city, open join, members-only chat
const clans = (await call("/api/community")).body.clans;
ok(clans.length >= 12 && clans.some((k) => k.slug === "colateral"), `the clan list holds the city's companies (${clans.length})`);
ok((await call("/api/community/chat?channel=clan:colateral", { jar: ana })).status === 403, "a clan chat is closed until you join");
ok((await call("/api/community", { jar: ana, method: "POST", body: { action: "join", slug: "colateral" } })).status === 200, "joining a clan is open");
ok((await call("/api/community", { jar: ana, method: "POST", body: { action: "join", slug: "no-such-company" } })).status === 404, "a clan that isn't in the city can't be joined");
ok((await call("/api/community/chat", { jar: ana, method: "POST", body: { channel: "clan:colateral", body: `clan hello ${stamp}` } })).status === 201, "a member posts in the clan chat");
const clanLog = await call("/api/community/chat?channel=clan:colateral", { jar: ana });
ok(clanLog.body.messages?.some((m) => m.body === `clan hello ${stamp}` && m.user.name === `Ana ${stamp}`), "the clan chat shows it with the sender's name");
ok(!JSON.stringify(clanLog.body).includes("@example.com"), "chat never exposes emails");
ok((await call("/api/community/chat?channel=clan:colateral", { jar: ben })).status === 403, "a non-member can't read the clan chat");
const detail = await call("/api/community/clans/colateral", { jar: ana });
ok(detail.body.isMember && detail.body.members.some((m) => m.id === anaId) && !detail.body.canRun, "the clan page lists Ana as a member (not its runner)");

// global chat: anyone reads, accounts post
await wait(800);
ok((await call("/api/community/chat", { jar: ben, method: "POST", body: { channel: "global", body: `world hello ${stamp}` } })).status === 201, "anyone with an account posts in the world chat");
const world = await call("/api/community/chat?channel=global");
ok(world.status === 200 && world.body.messages.some((m) => m.body === `world hello ${stamp}`) && world.body.canPost === false, "signed-out visitors read the world chat but can't post");
ok((await call("/api/community/chat", { method: "POST", body: { channel: "global", body: "hi" } })).status === 401, "posting needs an account");
ok((await call("/api/community/chat", { jar: ben, method: "POST", body: { channel: "global", body: "x".repeat(501) } })).status === 400, "messages are capped at 500 characters");

// friends and direct messages
const dm = `dm:${[anaId, benId].sort().join(":")}`;
ok((await call("/api/community/chat", { jar: ana, method: "POST", body: { channel: dm, body: "hi" } })).status === 403, "you can't message someone before you're friends");
ok((await call("/api/community", { jar: ana, method: "POST", body: { action: "friend", userId: benId, op: "request" } })).body.status === "pending", "Ana sends Ben a friend request");
const benState = await call("/api/community", { jar: ben });
ok(benState.body.friends.some((f) => f.id === anaId && f.incoming), "Ben sees the request");
ok((await call("/api/community/pulse", { jar: ben })).body.requests === 1, "the pulse counts it");
ok((await call("/api/community", { jar: ben, method: "POST", body: { action: "friend", userId: anaId, op: "accept" } })).body.status === "accepted", "Ben accepts");
await wait(800);
ok((await call("/api/community/chat", { jar: ana, method: "POST", body: { channel: dm, body: `psst ${stamp}` } })).status === 201, "friends can message each other");
ok((await call("/api/community/chat?channel=" + dm, { jar: ben })).body.messages.some((m) => m.body === `psst ${stamp}`), "Ben reads Ana's message");
ok((await call("/api/community/chat?channel=" + dm, { jar: stranger })).status === 401, "nobody else can read their messages");
const found = await call(`/api/community/people?q=${encodeURIComponent(`ben ${stamp}`)}`, { jar: ana });
ok(found.body.people?.length === 1 && !("email" in found.body.people[0]), "finding people by name shows names, never emails");

// meetings: only the company owner or an admin hosts; members join; signals reach only their addressee
ok((await call("/api/community/meet", { jar: ana, method: "POST", body: { slug: "colateral" } })).status === 403, "a plain member can't host a meeting");
await call("/api/auth/code", { jar: admin, method: "POST", body: { email: "admin@example.com", code: "admin-local" } });
const mt = await call("/api/community/meet", { jar: admin, method: "POST", body: { slug: "colateral", title: `Standup ${stamp}` } });
ok(mt.status === 201 && mt.body.meeting?.status === "live", "an admin hosts a meeting in the clan");
const mid = mt.body.meeting.id;
ok((await call("/api/community/pulse", { jar: ana })).body.live?.some((m) => m.id === mid), "Ana's pulse shows the live meeting in her clan");
ok((await call(`/api/community/meet/${mid}`, { jar: ben, method: "POST", body: { action: "join" } })).status === 403, "a non-member can't join the clan's meeting");
ok((await call(`/api/community/meet/${mid}`, { jar: ana, method: "POST", body: { action: "join" } })).status === 200, "Ana joins the meeting");
ok((await call(`/api/community/meet/${mid}`, { jar: admin, method: "POST", body: { action: "join" } })).status === 200, "the host joins too");
const adminId = (await call("/api/community", { jar: admin })).body.me.id;
await call(`/api/community/meet/${mid}`, { jar: admin, method: "POST", body: { action: "signal", to: anaId, data: { description: { type: "offer", sdp: `v=0 ${stamp}` } } } });
const poll = await call(`/api/community/meet/${mid}?in=1&after=0`, { jar: ana });
ok(poll.body.peers?.length === 2, `two people are in the room (${poll.body.peers?.length})`);
ok(poll.body.signals?.some((s) => s.from === adminId && s.data.description?.sdp === `v=0 ${stamp}`), "Ana receives the host's offer");
const hostPoll = await call(`/api/community/meet/${mid}?in=1&after=0`, { jar: admin });
ok(!hostPoll.body.signals?.length, "the host doesn't receive Ana's mail");
ok((await call(`/api/community/meet/${mid}`, { jar: ana, method: "POST", body: { action: "end" } })).status === 403, "only the host can end it for everyone");
ok((await call(`/api/community/meet/${mid}`, { jar: admin, method: "POST", body: { action: "end" } })).status === 200, "the host ends the meeting");
ok((await call(`/api/community/meet/${mid}?after=0`, { jar: ana })).body.meeting?.status === "ended", "it reads as ended");

// moderation: admins delete messages; members can't
const msgId = clanLog.body.messages.find((m) => m.body === `clan hello ${stamp}`).id;
ok((await call(`/api/community/chat?id=${msgId}`, { jar: ana, method: "DELETE" })).status === 403, "members can't delete messages");
ok((await call(`/api/community/chat?id=${msgId}`, { jar: admin, method: "DELETE" })).status === 200, "an admin deletes a message");
ok(!(await call("/api/community/chat?channel=clan:colateral", { jar: ana })).body.messages.some((m) => m.id === msgId), "and it's gone");

// leaving
ok((await call("/api/community", { jar: ana, method: "POST", body: { action: "leave", slug: "colateral" } })).status === 200, "Ana leaves the clan");
ok((await call("/api/community/chat?channel=clan:colateral", { jar: ana })).status === 403, "and its chat closes again");

console.log(fails ? `\n${fails} check(s) failed` : "\nall community checks passed");
process.exit(fails ? 1 : 0);
