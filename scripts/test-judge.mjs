// Acceptance test (docs/world-v2-plan.md 11.6) against a running local server: the parts a judge checks beyond
// scripts/smoke-api.sh. Art uploaded over MCP, drafts private until approved, send-back with a note, and visitors
// keeping the approved version while an edit waits for review. Usage: node scripts/test-judge.mjs [base-url]
import { readFileSync } from "node:fs";
const B = process.argv[2] ?? "http://localhost:3000";
if (!/localhost|127\.0\.0\.1|192\.168\./.test(B)) throw new Error("local servers only (uses the dev access codes)");

let fails = 0;
const ok = (cond, what) => { console.log(`${cond ? "PASS" : "FAIL"}  ${what}`); if (!cond) fails++; };

async function call(path, { jar, method = "GET", body, bearer, raw } = {}) {
  const headers = {};
  if (body) headers["content-type"] = "application/json";
  if (jar?.c) headers.cookie = jar.c;
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  const r = await fetch(B + path, { method, headers, body: body && JSON.stringify(body), redirect: "manual" });
  const set = r.headers.getSetCookie?.() ?? [];
  if (jar && set.length) {
    const m = new Map((jar.c ?? "").split("; ").filter(Boolean).map((s) => s.split(/=(.*)/s).slice(0, 2)));
    for (const s of set) { const [k, v] = s.split(";")[0].split(/=(.*)/s); m.set(k, v); }
    jar.c = [...m].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  return raw ? { status: r.status, body: j } : j;
}
const mcp = (token, id, name, args = {}) =>
  call("/api/mcp", { method: "POST", bearer: token, body: { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } } })
    .then((r) => { const c = r.result?.content?.[0]?.text; return { isError: !!r.result?.isError, data: c ? JSON.parse(c) : r }; });

const stamp = Date.now().toString(36);
const NAME = `Judge Check ${stamp}`;
const member = {}, admin = {}, visitor = {};
await call("/api/auth/join", { jar: member, method: "POST", body: { name: NAME, email: `judge-${stamp}@example.com` } });
// simulated $10 listing (brief p6): nothing unlocks before it; it records one receipt; paying again changes nothing
for (const [path, method] of [["/api/keys", "POST"], ["/api/brief.pdf", "GET"], ["/api/draft", "POST"]])
  ok((await call(path, { jar: member, method, raw: true })).status === 402, `${method} ${path} waits for the $10 listing (402)`);
ok((await call("/dashboard", { jar: member, raw: true })).status === 307, "the dashboard sends an unpaid member back to checkout");
const paid = await call("/api/pay", { jar: member, method: "POST" });
ok(paid.ok && paid.testMode && /^VT-\d{6}-[0-9A-F]{6}$/.test(paid.receipt?.id) && paid.receipt.amount === 1000 && paid.receipt.currency === "USD",
  `paying records a $10.00 test receipt (${paid.receipt?.id})`);
const again = await call("/api/pay", { jar: member, method: "POST" });
ok(again.receipt?.id === paid.receipt.id, "paying twice keeps the one receipt");
ok((await call("/api/pay", { method: "POST", raw: true })).status === 401, "paying needs a member session");
const { token } = await call("/api/keys", { jar: member, method: "POST" });

// 3. the MCP route end to end
const brief = await mcp(token, 1, "get_room_brief");
ok(!brief.isError && JSON.stringify(brief.data).length > 200, "MCP get_room_brief returns the brief");
const saved = await mcp(token, 2, "save_profile", { name: NAME, tagline: `Version one ${stamp}`, story: "First approved story.", category: "Cafe", logo: "https://example.com/logo.png" });
ok(!saved.isError, "MCP save_profile accepts the profile and a logo link");
const png = readFileSync("assets/template.png").toString("base64");
const up = await mcp(token, 3, "upload_room_art", { png_base64: png });
ok(!up.isError && /\/(img|rooms|uploads)|art/.test(JSON.stringify(up.data.draft?.art ?? up.data)), "MCP upload_room_art takes a transparent PNG");
const bad = await mcp(token, 4, "upload_room_art", { png_base64: Buffer.from("not a png").toString("base64") });
ok(bad.isError && bad.data.error, `MCP upload rejects junk with a message: "${bad.data.error}"`);
const st = await mcp(token, 5, "get_status");
ok(st.data.routes?.mcp, "the MCP tick is recorded");

// private until approved
const roomId = st.data.id, slug = st.data.slug;
const home = await call(`/`, { raw: true });
ok(!String(home.body).includes(slug), "a draft is not in the public city");
const pubOne = await call(`/p/${slug}`, { raw: true });
ok(pubOne.status === 404 || !String(pubOne.body).includes("First approved story"), `a draft has no public profile (status ${pubOne.status})`);
const peek = await call(`/preview/${roomId}`, { jar: visitor, raw: true });
ok(peek.status !== 200 || !String(peek.body).includes("First approved story"), `a stranger cannot open the draft preview (status ${peek.status})`);
const own = await call(`/preview/${roomId}`, { jar: member, raw: true });
ok(own.status === 200, `the owner can open the preview (status ${own.status})`);

// 5-6. submit, admin approves
const sub = await mcp(token, 6, "submit_for_review");
ok(!sub.isError && sub.data.status === "pending", "MCP submit_for_review puts it in the queue");
await call("/api/auth/code", { jar: admin, method: "POST", body: { email: "admin@example.com", code: "admin-local" } });
const asMember = await call("/api/admin/review", { jar: member, method: "POST", body: { action: "approve", roomId }, raw: true });
ok(asMember.status === 401 || asMember.status === 403, `a member cannot approve (status ${asMember.status})`);
const ap = await call("/api/admin/review", { jar: admin, method: "POST", body: { action: "approve", roomId } });
ok(ap.ok && ap.cell, `admin approves onto cell ${JSON.stringify(ap.cell)}`);
const live1 = await call(`/p/${slug}`, { raw: true });
ok(live1.status === 200 && String(live1.body).includes(`Version one ${stamp}`), "the approved room is public");

// 7. edit, send back with a note, resubmit: visitors keep version one throughout
await mcp(token, 7, "save_profile", { tagline: `Version two ${stamp}` });
await mcp(token, 8, "submit_for_review");
let v = await call(`/p/${slug}`);
ok(String(v).includes(`Version one ${stamp}`) && !String(v).includes(`Version two ${stamp}`), `visitors still see version one while the edit waits (v1 ${String(v).includes(`Version one ${stamp}`)}, v2 ${String(v).includes(`Version two ${stamp}`)})`);
await call("/api/admin/review", { jar: admin, method: "POST", body: { action: "sendBack", roomId, note: "Please add a price." } });
const back = await mcp(token, 9, "get_status");
ok(JSON.stringify(back.data).includes("Please add a price."), "the owner sees the admin's note");
await mcp(token, 10, "save_profile", { tagline: `Version two ${stamp}`, price: "$5 a month" });
await mcp(token, 11, "submit_for_review");
await call("/api/admin/review", { jar: admin, method: "POST", body: { action: "approve", roomId } });
v = await call(`/p/${slug}`);
ok(String(v).includes(`Version two ${stamp}`) && !String(v).includes(`Version one ${stamp}`), "after approval visitors see version two");

// complete profile (brief p17): owner, dated updates via MCP, live only after approval
const own2 = await mcp(token, 12, "save_profile", { owner: `Owner ${stamp}`, stat: "12 cafés served as of 6 Dec 2026" });
ok(!own2.isError, "save_profile takes the owner and a dated stat");
const posted = await mcp(token, 13, "post_update", { text: `Opened a second shop ${stamp}` });
ok(!posted.isError && posted.data.posted?.date === new Date().toISOString().slice(0, 10), "MCP post_update adds a dated update");
const mo = await mcp(token, 20, "save_profile", { motion: "beacon" });
ok(!mo.isError, "save_profile takes a light effect (motion bonus)");
const badMo = await mcp(token, 21, "save_profile", { motion: "fireworks" });
ok(badMo.isError, "an unknown light effect is refused");
ok(JSON.stringify(brief.data).includes("beacon"), "the brief lists the light effects");
const badUp = await mcp(token, 14, "post_update", {});
ok(badUp.isError, "post_update without text is refused");
v = await call(`/p/${slug}`);
ok(!String(v).includes(`Opened a second shop ${stamp}`), "the update stays private until approved");
await mcp(token, 15, "submit_for_review");
await call("/api/admin/review", { jar: admin, method: "POST", body: { action: "approve", roomId } });
v = await call(`/p/${slug}`);
ok(String(v).includes(`Opened a second shop ${stamp}`) && String(v).includes(`Owner ${stamp}`), "after approval the update and owner are public");

// voting (brief p16): one vote per member, changeable; every 10 net votes grows the building; not on your own room
const vote = (jar, s, value) => call(`/api/rooms/${s}/vote`, { jar, method: "POST", body: { value }, raw: true });
const voters = [];
for (let i = 0; i < 2; i++) {
  const vj = {};
  await call("/api/auth/join", { jar: vj, method: "POST", body: { name: `Voter ${i}`, email: `voter-${stamp}-${i}@example.com` } });
  voters.push(vj);
}
ok((await vote({}, "colateral", 1)).status === 401, "signed out visitors cannot vote");
const v0 = (await vote(voters[0], "colateral", 0)).body.votes;
const up1 = await vote(voters[0], "colateral", 1);
ok(up1.status === 200 && up1.body.votes === v0 + 1 && up1.body.mine === 1, "an upvote adds one");
ok((await vote(voters[0], "colateral", 1)).body.votes === v0 + 1, "voting the same way twice still counts once");
ok((await vote(voters[0], "colateral", -1)).body.votes === v0 - 1, "changing to a downvote swings it by two");
ok((await vote(voters[0], "colateral", 0)).body.votes === v0, "removing the vote restores the count");
const mine = await call("/api/rooms/colateral/vote", { jar: voters[0] });
ok(mine.mine === 0, "the member's own vote reads back");
const toTen = 10 - (v0 % 10 || 10) + 1; // votes needed from here to cross the next multiple of ten, when within reach
if (v0 % 10 === 9) {
  const g = await vote(voters[1], "colateral", 1);
  ok(g.body.changed === true && g.body.levels === Math.floor((v0 + 1) / 10), "9 → 10 net votes grows the building one size");
  const s2 = await vote(voters[1], "colateral", 0);
  ok(s2.body.changed === true, "back to 9 shrinks it again");
} else console.log(`(skip 9 → 10 check: colateral is at ${v0}, ${toTen} away)`);
ok((await vote(member, slug, 1)).status === 403, "a member cannot vote for their own room");

// share link
const share = await call(`/p/${slug}`, { raw: true });
ok(share.status === 200, `/p/${slug} opens without signing in (status ${share.status})`);

// judge access: a shared code opens a new account or a code-made one, never a /join member's or (member code) an admin's
const code = (email, c) => call("/api/auth/code", { jar: {}, method: "POST", body: { email, code: c }, raw: true });
ok((await code(`judge-m-${stamp}@example.com`, "member-local")).status === 200, "the member code opens a new judge account");
ok((await code(`judge-m-${stamp}@example.com`, "member-local")).status === 200, "and opens it again later");
ok((await code(`judge-${stamp}@example.com`, "member-local")).status === 409, "the member code cannot open a /join member's account");
ok((await code(`judge-${stamp}@example.com`, "admin-local")).status === 409, "nor can the admin code");
ok((await code("admin@example.com", "member-local")).status === 409, "the member code cannot open an admin account");
ok((await code(`judge-a-${stamp}@example.com`, "wrong-code")).status === 401, "a wrong code is refused");
const j = {};
await call("/api/auth/code", { jar: j, method: "POST", body: { email: `judge-m2-${stamp}@example.com`, code: "member-local" } });
const k = await call("/api/keys", { jar: j, method: "POST", raw: true });
ok(k.status === 201 && k.body.token, "a judge's code account can create an API key straight away (listing counted as paid)");

// leave the shared city as it was: the test room comes back out
const rm = await call("/api/admin/review", { jar: admin, method: "POST", body: { action: "remove", roomId } });
ok(rm.ok && rm.status === "rejected", "an admin can take a room out of the city");
ok(!String(await call("/")).includes(`Version two ${stamp}`), "and it is gone from the public city");

console.log(fails ? `\n${fails} check(s) failed` : "\nall judge checks passed");
process.exit(fails ? 1 : 0);
