// v14 test: fills a running dev server's city through the real member flow (join, pay, key, draft, submit) and
// approves each room as admin, so district 1 fills up and district 2 opens. Local only (uses the dev access codes).
// Usage: node scripts/fill-city.mjs [count] [base-url]
const N = Number(process.argv[2] ?? 6);
const B = process.argv[3] ?? "http://localhost:3000";
if (!/localhost|127\.0\.0\.1|192\.168\./.test(B)) throw new Error("fill-city only runs against a local server");

const COMPANIES = [
  ["Pixel Forge Games", "Indie arcade games for the whole family", "Gaming", "#8a5cf6"],
  ["Brew & Byte", "A coffee bar for remote founders", "Cafe", "#c9773a"],
  ["Lift Lab", "Strength coaching that fits a desk job", "Fitness gym", "#e0453e"],
  ["Northwind Robotics", "Hardware prototypes in two weeks", "Hardware maker", "#f08c2a"],
  ["Ledgerly", "Bookkeeping for small online shops", "Finance", "#2f9e6e"],
  ["Studio Halftone", "Brand films and product video", "Design studio", "#e14f9b"],
  ["Cloudnest", "Hosting for AI side projects", "SaaS software", "#3a7bf0"],
  ["Tiny Threads", "Handmade kids' clothing shop", "Ecommerce shop", "#f2b632"],
  ["Growth Loop", "Growth marketing for B2B startups", "Marketing agency", "#1fb5ad"],
  ["Prompt School", "Courses on building with AI", "Education academy", "#5b6cf0"],
  ["Ferment Co", "Small-batch kombucha bar", "Cafe", "#7aa83c"],
  ["Volt Works", "IoT kits for classrooms", "Electronics", "#f05a28"],
  ["Quest Hall", "Board game nights and esports", "Entertainment", "#a743d9"],
  ["Copper Mint", "Payments for creators", "Fintech", "#d08b3a"],
  ["Inkwell", "A newsletter studio for writers", "Creative studio", "#3d3d8f"],
  ["Rally Run", "A running club app", "Fitness app", "#ff6b4a"],
  ["Market Stall", "A marketplace for local makers", "Shop", "#d9534f"],
];

async function call(path, { jar, method = "GET", body, bearer } = {}) {
  const headers = { "content-type": "application/json" };
  if (jar?.c) headers.cookie = jar.c;
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  const r = await fetch(B + path, { method, headers, body: body && JSON.stringify(body) });
  const set = r.headers.getSetCookie?.() ?? [];
  if (jar && set.length) {
    const m = new Map((jar.c ?? "").split("; ").filter(Boolean).map((s) => s.split(/=(.*)/s).slice(0, 2)));
    for (const s of set) { const [kv] = s.split(";"); const [k, v] = kv.split(/=(.*)/s); m.set(k, v); }
    jar.c = [...m].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  if (!r.ok) throw new Error(`${method} ${path} ${r.status}: ${t.slice(0, 200)}`);
  return j;
}

const admin = {};
await call("/api/auth/code", { jar: admin, method: "POST", body: { email: "admin@example.com", code: "admin-local" } });
const stamp = Date.now().toString(36);
for (let i = 0; i < N; i++) {
  const [name, tagline, category, accent] = COMPANIES[i % COMPANIES.length];
  const jar = {};
  await call("/api/auth/join", { jar, method: "POST", body: { name, email: `fill-${stamp}-${i}@example.com` } });
  await call("/api/pay", { jar, method: "POST" });
  const { token } = await call("/api/keys", { jar, method: "POST" });
  await call("/api/v1/draft", { method: "PUT", bearer: token, body: { name, tagline, category, accent, story: `${name}: ${tagline}.` } });
  const sub = await call("/api/draft", { jar, method: "POST" });
  const roomId = sub.roomId ?? sub.room?.id ?? sub.id;
  const rev = await call("/api/admin/review", { jar: admin, method: "POST", body: { action: "approve", roomId } });
  console.log(`${i + 1}. ${name} -> ${JSON.stringify(rev).slice(0, 120)}`);
}
