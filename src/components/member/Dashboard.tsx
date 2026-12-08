"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { draftView } from "@/lib/drafts";
import Shell from "./Shell";
import Time from "./Time";
import s from "./member.module.css";
import w from "./wizard.module.css";
import { cutout } from "./cutout";
import type { Receipt } from "@/lib/auth";
import { MOTION_HELP, MOTIONS, type FixPart } from "@/lib/types";

type View = ReturnType<typeof draftView>;
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");
const LOGO_PRESETS = Array.from({ length: 8 }, (_, i) => `/ui/logo-${i + 1}.webp`);
const SCREENS = [
  { key: "look", title: "Your look", mascot: "paint", say: "First, how your project looks: a logo and a banner. No files? Just pick one of ours." },
  { key: "building", title: "Your building", mascot: "build", say: "Now your building in the city. Pick a ready-made one, or make your own in an image app. Your logo goes on its roof." },
  { key: "details", title: "Your details", mascot: "laptop", say: "Now tell people about it: type your details below, or let your AI write them for you." },
  { key: "send", title: "Send", mascot: "send", say: "Last screen! Check how it looks, then send it to us for review." },
] as const;
const PART_SCREEN: Record<FixPart, number> = { logo: 0, banner: 0, building: 1, details: 2 };
const PART_LABEL: Record<FixPart, string> = { logo: "Your logo", banner: "Your banner", building: "Your building", details: "Your details (name, tagline, story)" };
const FIX_SAY = [
  "The admin asked about how your project looks. Change it here, then go to Send.",
  "The admin asked about your building. Upload a new picture, then go to Send.",
  "The admin asked about your details. Ask your AI to change them, or type them yourself.",
  "All fixed? Send it again and we'll take another look.",
];
const STATUS_LABEL: Record<string, string> = { draft: "not sent yet", pending: "waiting for review", rejected: "changes asked", approved: "live" };
function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className={w.step}>
      <div className={cx(w.num, done && w.numDone)}>{done ? "✓" : n}</div>
      <div className={w.body}>
        <small className={w.stepOf}>Step {n}</small>
        <h2>{title}</h2>
        {children}
      </div>
    </section>
  );
}
const BANNER_PRESETS = Array.from({ length: 6 }, (_, i) => `banner-${i + 1}`);
type Key = { id: string; prefix: string; createdAt: string; lastUsedAt: string | null };
type Form = Record<string, string>;

const FIELDS: [key: string, label: string, hint?: string, long?: boolean][] = [
  ["name", "Product or brand name"],
  ["owner", "Owner", "Your name, shown under the brand"],
  ["tagline", "Tagline", "One line: what it does"],
  ["story", "Story", "Why you built it and where it is going", true],
  ["category", "Category", "e.g. Developer tools"],
  ["audience", "Who it is for"],
  ["problem", "The problem it solves", undefined, true],
  ["price", "Price"],
  ["location", "Country"],
  ["stat", "A dated user or sales count", 'e.g. "1,200 users on 5 Dec 2026"'],
  ["contact", "Contact", "An email or a contact page link"],
  ["logo", "Logo link", "https://… a square image, shown on your rooftop sign"],
  ["ctaLabel", "Button label"],
  ["ctaUrl", "Button link", "https://…"],
  ["accent", "Brand colour", "hex, like #3ee08a"],
  ["motion", "Light effect", "drawn over your building in the city"],
  ["featured", "Featured work", "One per line: Title | one line | https://link (up to six)", true],
  ["updates", "Updates", "One per line, newest first: 2026-12-06 | what happened (a line without a date gets today's)", true],
];

const ROUTES: [key: "mcp" | "api" | "pdf" | "upload", title: string, waiting: string][] = [
  ["mcp", "MCP", "Waiting for your agent…"],
  ["api", "API", "Waiting for an API call…"],
  ["pdf", "PDF", "Download the brief below"],
  ["upload", "Upload", "Upload a PNG below"],
];

function toForm(v: View | null): Form {
  const p = (v?.draft?.profile ?? {}) as Record<string, unknown>;
  const f: Form = {};
  for (const [k] of FIELDS) f[k] = typeof p[k] === "string" ? (p[k] as string) : "";
  const feat = (p.featured as { title: string; description: string; url?: string }[] | undefined) ?? [];
  f.featured = feat.map((x) => [x.title, x.description, x.url].filter(Boolean).join(" | ")).join("\n");
  const ups = (p.updates as { date: string; text: string }[] | undefined) ?? [];
  f.updates = ups.map((x) => `${x.date} | ${x.text}`).join("\n");
  return f;
}

function fromForm(f: Form) {
  const out: Record<string, unknown> = {};
  for (const [k] of FIELDS) if (k !== "featured" && k !== "updates" && (f[k] ?? "") !== "") out[k] = f[k];
  const today = new Date().toISOString().slice(0, 10);
  out.updates = (f.updates ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 10).map((l) => {
    const m = /^(\d{4}-\d{2}-\d{2})\s*\|\s*(.+)$/.exec(l);
    return m ? { date: m[1], text: m[2] } : { date: today, text: l };
  });
  out.featured = (f.featured ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 6).map((l) => {
    const [title, description = "", url] = l.split("|").map((x) => x.trim());
    return url ? { title, description, url } : { title, description };
  });
  return out;
}

// v18.4: manual mode's screen 3: the AI only fills in the details (the member picks the rest)
const DETAILS_PROMPT = `Help me fill in my project's details on Vibe Tribe. Don't install anything: talk to the Vibe Tribe MCP
server directly over HTTP (JSON-RPC 2.0 POST, method "tools/call", with the Authorization header below).
1. Call get_room_brief and ask me its questions one at a time, in plain words (skip the logo question).
2. Save my answers with save_profile.
3. Also send my tagline and story once with a PUT request to /api/v1/draft on the same site (same key, JSON body).
Don't choose a building, logo or banner and don't submit: I'll do that myself on the page.
My connection details:`;

// v18: what the wizard asks people to paste into their AI agent and their image app
const AGENT_PROMPT = `Add my project to Vibe Tribe for me. Do every step yourself; I only answer your questions.
Don't install anything: talk to the Vibe Tribe MCP server directly over HTTP (JSON-RPC 2.0 POST, method "tools/call",
with the Authorization header below). If you can't make web requests, tell me what to allow.
1. Call get_room_brief and ask me its questions one at a time, in plain words (skip the logo link question).
2. Save my answers with save_profile.
3. Also send my tagline and story once with a PUT request to /api/v1/draft on the same site (same key, JSON body).
4. Ask me for my logo. If I give you an image file, send it with upload_logo (base64). If I don't have one, that's fine.
5. Call get_presets. From my answers, pick the building that fits my project best, a banner that matches its mood,
   and a logo only if I didn't give you one. Save them with choose_presets and tell me what you picked in one line.
6. Call submit_for_review, then get_status.
7. Tell me: "Your project is waiting for review. Once it's approved you can change the building, logo and banner
   yourself on your Vibe Tribe dashboard."
My connection details:`;
const IMAGE_PROMPT =
  "Make my building for Vibe Tribe from the attached brief (PDF) and my logo. Follow the brief's prompt exactly: build it on the empty plot from the template, same angle and light, my logo big on the roof. Give me a PNG with a transparent background.";

function Copy({ text, big }: { text: string; big?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={big ? s.btn : s.ghost} style={big ? undefined : { minHeight: 32, padding: "0 12px", fontSize: 13 }}
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>
      {done ? "Copied ✓" : big ? "Copy message" : "Copy"}
    </button>
  );
}

/** An iframe of the draft preview, scaled to fit its box. */
function Device({ src, w, h, max }: { src: string; w: number; h: number; max: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(max / w);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.max(80, Math.min(max, el.clientWidth - 12)) / w));
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, max]);
  return (
    <div ref={ref} style={{ width: "100%", maxWidth: max + 12 }}>
      <div className={s.frame} style={{ width: w * scale + 12, height: h * scale + 12 }}>
        <iframe src={src} width={w} height={h} style={{ transform: `scale(${scale})` }} title={`Preview at ${w}×${h}`} loading="lazy" />
      </div>
    </div>
  );
}


export default function Dashboard({ user, initial, initialKeys, others = [] }: {
  user: { name: string; email: string; admin: boolean; receipt: Receipt | null; viaCode: boolean }; initial: View | null; initialKeys: Key[];
  others?: { slug: string; name: string; status: string; live: boolean }[];
}) {
  const [view, setView] = useState<View | null>(initial);
  const [form, setForm] = useState<Form>(() => toForm(initial));
  const dirty = useRef(false);
  const [keys, setKeys] = useState(initialKeys);
  const [token, setToken] = useState<string | null>(null);
  const [tab, setTab] = useState<"claude" | "gemini" | "codex" | "curl">("claude");
  const [msg, setMsg] = useState<{ ok?: string; err?: string; at?: string }>({});
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [phone, setPhone] = useState<"portrait" | "landscape">("portrait");
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/draft", { cache: "no-store" });
    if (!res.ok) return;
    const v = (await res.json()) as View;
    if (!v.slug) return;
    setView(v);
    if (!dirty.current) setForm(toForm(v));
    fetch("/api/upload/banner", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setBanner({ url: d.banner, ref: d.ref })).catch(() => {});
  }, []);

  // the route ticks update live when an agent calls the MCP server or the API
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && refresh(), 4000);
    return () => clearInterval(t);
  }, [refresh]);

  const say = (m: { ok?: string; err?: string }, at: string) => setMsg({ ...m, at });

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy("save");
    const res = await fetch("/api/draft", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(fromForm(form)) });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return say({ err: [data.error, ...(data.issues ?? [])].filter(Boolean).join(" ") }, "profile");
    dirty.current = false;
    setView(data);
    setForm(toForm(data));
    say({ ok: "Saved to your draft." }, "profile");
  }

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [screen, setScreen] = useState(0);
  // v18.4: two ways to add a project: "auto" (your AI agent does everything) or "manual" (the 4 screens yourself)
  const [mode, setModeState] = useState<"auto" | "manual" | null>(null);
  const modeKey = `vt-mode-${initial?.id ?? "new"}`;
  useEffect(() => {
    const saved = localStorage.getItem(modeKey) as "auto" | "manual" | null;
    setModeState(saved ?? (initial?.routes?.mcp ? "auto" : null));
  }, [modeKey, initial?.routes?.mcp]);
  const setMode = (m: "auto" | "manual" | null) => { setModeState(m); if (m) localStorage.setItem(modeKey, m); else localStorage.removeItem(modeKey); };
  const [buildings, setBuildings] = useState<{ id: string; label: string; fits: string; img: string; avif?: string }[]>([]);
  useEffect(() => {
    fetch("/api/draft/preset").then((r) => r.json()).then((d) => setBuildings(d.buildings ?? [])).catch(() => {});
  }, []);
  async function pickBuilding(id: string) {
    setBusy("building");
    const res = await fetch("/api/draft/preset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ building: id }) });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return say({ err: data.error ?? "Couldn't save that building." }, "building");
    setView(data);
    say({ ok: "Building saved. You can see it in the preview on the last screen." }, "building");
  }
  const topRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  // v18: the project page's banner: an upload or one of the presets
  const [banner, setBanner] = useState<{ url: string | null; ref: string }>({ url: null, ref: "" });
  useEffect(() => {
    fetch("/api/upload/banner", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setBanner({ url: d.banner, ref: d.ref })).catch(() => {});
  }, []);
  async function saveBanner(body: { dataUrl: string } | { preset: string }) {
    setBusy("banner");
    try {
      const res = await fetch("/api/upload/banner", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return say({ err: data.error ?? "Upload failed." }, "banner");
      setBanner({ url: data.banner, ref: data.ref });
      say({ ok: "Banner saved. It's the cover of your project page." }, "banner");
    } finally {
      setBusy(null);
    }
  }
  const readFile = (f: File) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => bad(new Error("That picture couldn't be read.")); r.readAsDataURL(f); });
  async function pickLogoPreset(url: string) {
    setBusy("logo");
    const res = await fetch("/api/draft", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ logo: url }) });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return say({ err: data.error ?? "Couldn't save that logo." }, "logo");
    setLogoPreview(null);
    setView(data);
    say({ ok: "Logo saved. You can upload your own any time." }, "logo");
  }
  async function uploadLogo(file: File) {
    setBusy("logo");
    try {
      const c = await cutout(file, { max: 1024 });
      setLogoPreview(c.dataUrl);
      const res = await fetch("/api/upload/logo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dataUrl: c.dataUrl }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return say({ err: data.error ?? "Upload failed." }, "logo");
      setView(data);
      say({ ok: c.removed ? "Logo saved, with its background removed." : "Logo saved." }, "logo");
    } catch (e) {
      say({ err: (e as Error).message }, "logo");
    } finally {
      setBusy(null);
    }
  }
  /** a building from an image app: a plain background is removed first, then it goes to the usual PNG check */
  async function uploadBuilding(file: File) {
    setBusy("upload");
    try {
      const c = await cutout(file, { max: 4096, min: 512 });
      await upload(new File([c.blob], "building.png", { type: "image/png" }));
    } catch (e) {
      setBusy(null);
      say({ err: (e as Error).message }, "upload");
    }
  }

  async function upload(file: File) {
    setBusy("upload");
    setWarnings([]);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return say({ err: data.error ?? "Upload failed." }, "upload");
    setWarnings(data.warnings ?? []);
    setView(data);
    say({ ok: "Your building is saved. See it in the preview in step 4." }, "upload");
  }

  async function newKey() {
    setBusy("key");
    const res = await fetch("/api/keys", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return say({ err: data.error ?? "Could not create a key." }, "key");
    setToken(data.token);
    setKeys((k) => [{ id: data.key.id, prefix: data.key.prefix, createdAt: data.key.createdAt, lastUsedAt: null }, ...k]);
  }

  async function revoke(id: string) {
    const res = await fetch(`/api/keys/${id}`, { method: "DELETE" });
    if (res.ok) setKeys((k) => k.filter((x) => x.id !== id));
  }

  async function submit() {
    if (dirty.current) await save();
    setBusy("submit");
    const res = await fetch("/api/draft", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) return say({ err: data.error ?? "Could not submit." }, "submit");
    setView(data);
    setEditing(false);
    say({ ok: "Submitted. An admin will place your room or send it back with a note." }, "submit");
  }

  const k = token ?? "vt_YOUR_KEY";
  const mcp = `${origin}/api/mcp`;
  const snippets = {
    claude: `claude mcp add --transport http vibe-tribe ${mcp} \\\n  --header "Authorization: Bearer ${k}"`,
    gemini: `// ~/.gemini/settings.json\n{\n  "mcpServers": {\n    "vibe-tribe": {\n      "httpUrl": "${mcp}",\n      "headers": { "Authorization": "Bearer ${k}" }\n    }\n  }\n}`,
    codex: `# ~/.codex/config.toml\n[mcp_servers.vibe-tribe]\nurl = "${mcp}"\nbearer_token_env_var = "VIBE_TRIBE_KEY"\n\n# then, in your shell\nexport VIBE_TRIBE_KEY=${k}`,
    curl: `curl -X PUT ${origin}/api/v1/draft \\\n  -H "Authorization: Bearer ${k}" -H "content-type: application/json" \\\n  -d '{"tagline":"What it does","story":"Why I built it"}'\n\ncurl -X POST ${origin}/api/v1/draft/art \\\n  -H "Authorization: Bearer ${k}" -H "content-type: image/png" \\\n  --data-binary @my-room.png`,
  };
  const status = view?.status ?? "draft";
  const sig = view?.draft ? `${view.draft.art}|${JSON.stringify(view.draft.profile).length}|${view.draft.profile.name}` : "";
  const previewSrc = view?.id ? `/preview/${view.id}?v=${encodeURIComponent(sig).slice(0, 80)}` : null;
  const Msg = ({ at }: { at: string }) => (msg.at === at ? <>{msg.ok && <p className={s.ok}>{msg.ok}</p>}{msg.err && <p className={s.error}>{msg.err}</p>}</> : null);

  // v18: the wizard's progress, read from the draft
  const prof = (view?.draft?.profile ?? {}) as Record<string, unknown>;
  const routes = view?.routes ?? {};
  const done = {
    logo: !!prof.logo && !!banner.ref,
    building: !!routes.upload || /\/sprites\/s-/.test(view?.draft?.art ?? ""),
    details: !!(prof.tagline && prof.story),
    sent: status === "pending" || status === "approved",
  };
  const detailsMsg =
    DETAILS_PROMPT + `\nMCP server URL: ${mcp}\nAuthorization: Bearer ${k}`;
  const agentMsg =
    AGENT_PROMPT +
    (done.logo ? "\n(Skip the logo question: my logo is already uploaded.)" : "") +
    `\nMCP server URL: ${mcp}\nAuthorization: Bearer ${k}`;
  // v18: 4 screens of 2 steps, with the mascot saying what to do on each
  const cur = SCREENS[screen];
  const screenDone = [done.logo, done.building, done.details, done.sent];
  // v18.3: sent back by an admin (it stays "sent back" while the member edits, until they send it again)
  const sentBack = !!view?.reviewNote && (status === "rejected" || status === "draft");
  const fix = sentBack ? ((view?.reviewFix ?? []) as FixPart[]) : [];
  const tone: "pending" | "approved" | "rejected" = sentBack ? "rejected" : status === "approved" ? "approved" : "pending";
  const showState = status === "pending" || status === "approved" || sentBack;
  const fixing = sentBack && editing && fix.length > 0;
  // in fix mode only the screens with a part to change (and Send) show up
  const visible = fixing ? [...new Set([...fix.map((p) => PART_SCREEN[p]), 3])].sort() : [0, 1, 2, 3];
  const pos = Math.max(0, visible.indexOf(screen));
  const show = (p: FixPart) => !fixing || fix.includes(p);
  const go = (i: number) => { setScreen(Math.max(0, Math.min(SCREENS.length - 1, i))); requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const startFix = (i: number) => { setEditing(true); go(i); };
  const Others = () =>
    others.length > 0 ? (
      <div className={w.others}>
        <span>Your other projects:</span>
        {others.map((o) => (
          <a key={o.slug} href={`/dashboard?project=${o.slug}`}>{o.name}<small>{o.live ? "live" : STATUS_LABEL[o.status] ?? o.status}</small></a>
        ))}
      </div>
    ) : null;

  const keyBlock = (
    <>
      <div className={w.row}>
        <button className={s.btn} onClick={newKey} disabled={busy === "key"}>{busy === "key" ? "Creating…" : token ? "Create a new key" : "Create API key"}</button>
        {token && <span className={s.ok} style={{ margin: 0 }}>✓ Key created, it&apos;s in the message</span>}
      </div>
      <Msg at="key" />
      {keys.length > 0 && (
        <div className={w.keys}>
          Your keys:
          {keys.map((x) => (
            <span key={x.id}>{x.prefix}…{x.lastUsedAt ? <Time iso={x.lastUsedAt} prefix=" · used " /> : " · not used yet"}
              <button onClick={() => revoke(x.id)} aria-label={`Revoke ${x.prefix}`}>×</button></span>
          ))}
        </div>
      )}
    </>
  );
  const detailsForm = (
    <form onSubmit={save} onChange={() => (dirty.current = true)}>
      <div className={s.grid2}>
        {FIELDS.filter(([key]) => key !== "logo").map(([key, label, hint, long]) => (
          <label key={key} className={s.field} style={long ? { gridColumn: "1 / -1" } : undefined}>
            <span>{label} {hint && <small>{hint}</small>}</span>
            {key === "motion" ? (
              <select className={s.input} value={form.motion || "none"} onChange={(e) => setForm({ ...form, motion: e.target.value })}>
                {MOTIONS.map((m) => <option key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}: {MOTION_HELP[m]}</option>)}
              </select>
            ) : long ? (
              <textarea className={s.textarea} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            ) : (
              <input className={s.input} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            )}
          </label>
        ))}
      </div>
      <button className={s.green} disabled={busy === "save"}>{busy === "save" ? "Saving…" : "Save my details"}</button>
      <Msg at="profile" />
    </form>
  );
  const devBlock = (
    <details className={w.more}>
      <summary>For developers: connect it as an MCP server (Claude Code, Gemini CLI, Codex, curl)</summary>
      <div className={s.tabs} style={{ marginTop: 12 }}>
        {([["claude", "Claude Code"], ["gemini", "Gemini CLI"], ["codex", "Codex"], ["curl", "curl"]] as const).map(([id, label]) => (
          <button key={id} className={tab === id ? s.tabOn : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
        <span style={{ flex: 1 }} />
        <Copy text={snippets[tab].replace(/^(\/\/|#) ~.*\n/, "")} />
      </div>
      <code className={s.code}>{snippets[tab]}</code>
    </details>
  );
  const isPreset = /\/sprites\/s-/.test(view?.draft?.art ?? "");
  const AUTO_STEPS: [boolean, string, string][] = [
    [!!routes.mcp, "Your AI is connected", "Waiting for your AI to connect…"],
    [done.details, "Your details are saved", "Your details"],
    [!!prof.logo, "Logo added", "Your logo"],
    [isPreset || !!routes.upload, "Building picked", "Your building"],
    [!!banner.ref, "Banner picked", "Your banner"],
    [status === "pending" || status === "approved", "Sent for review", "Send for review"],
  ];
  const autoView = (
    <>
      <div className={w.guide}>
        <img src="/ui/mascot-laptop.webp" alt="" />
        <div className={w.bubble}>
          <small>Automatic</small>
          <p>Sit back! Your AI asks you a few questions, then picks a building, a logo and a banner for you and sends it for review. Just 2 steps:</p>
        </div>
      </div>
      <Step n={1} title="Create your key" done={!!token || keys.length > 0}>
        <p>It lets your AI add the project for you. It goes into the message in step 2 by itself.</p>
        {keyBlock}
      </Step>
      <Step n={2} title="Give this message to your AI" done={!!routes.mcp}>
        <p>Copy it and paste it into Claude, Codex or any AI agent. Then just answer its questions.</p>
        <div className={`${w.copyBox} ${token ? "" : w.dim}`}>
          <p>{agentMsg}</p>
          {token ? <Copy text={agentMsg} big /> : <small>Create your key first (step 1)</small>}
        </div>
        {devBlock}
      </Step>
      <section className={w.watch}>
        <h3>Watch it happen <small>this page updates by itself</small></h3>
        <ul>
          {AUTO_STEPS.map(([ok, yes, no], i) => {
            const next = !ok && AUTO_STEPS.slice(0, i).every(([d]) => d);
            return <li key={yes} className={ok ? w.wOk : next ? w.wNow : undefined}><i>{ok ? "✓" : next ? "…" : ""}</i>{ok ? yes : no}</li>;
          })}
        </ul>
        <p>Once it&apos;s approved you can change the building, logo and banner yourself.</p>
      </section>
      <p className={w.switch}>Rather do it yourself? <button className={w.link} onClick={() => { setMode("manual"); go(0); }}>Switch to manual</button></p>
    </>
  );
  const chooser = (
    <>
      <div className={w.guide}>
        <img src="/ui/mascot-wave.webp" alt="" />
        <div className={w.bubble}>
          <small>Let&apos;s start</small>
          <p>Hi! How do you want to add your project? You can switch any time.</p>
        </div>
      </div>
      <div className={w.choose}>
        <button className={cx(w.choice, w.choiceAuto)} onClick={() => setMode("auto")}>
          <img src="/ui/mascot-laptop.webp" alt="" />
          <span className={w.tag}>Easiest</span>
          <b>Automatic</b>
          <p>Your AI agent (Claude, Codex or any other) does everything. You just answer a few questions.</p>
          <span className={w.cta}>2 steps →</span>
        </button>
        <button className={cx(w.choice, w.choiceManual)} onClick={() => { setMode("manual"); go(0); }}>
          <img src="/ui/mascot-paint.webp" alt="" />
          <span className={w.tag}>Your way</span>
          <b>Manual</b>
          <p>Go through the steps yourself: pick a logo, a banner and one of {buildings.length || 18} ready-made buildings.</p>
          <span className={w.cta}>4 short screens →</span>
        </button>
      </div>
    </>
  );
  const flow = fixing || !!view?.live || mode === "manual" ? "manual" : mode === "auto" ? "auto" : "choose";

  return (
    <Shell
      brand={false}
      title="Add your project"
      close={view?.live ? `/p/${view.slug}` : "/city"}
      right={user.admin ? <Link className={s.brand} href="/admin">Back office</Link> : undefined}
    >
      {showState && !editing ? (
        <div className={cx(w.statusPage, w[tone])}>
          <img className={w.statusMascot} src={`/ui/mascot-${tone === "pending" ? "wait" : tone === "approved" ? "party" : "think"}.webp`} alt="" />
          <small className={w.statusName}>{prof.name as string}</small>
          <h2>{tone === "pending" ? "Waiting for review" : tone === "approved" ? "Your project is live in the city!" : "A small change, then it's in"}</h2>
          <p>
            {tone === "pending"
              ? "Thanks! An admin is checking your project now. We'll put it in the city as soon as it's approved, and this page shows it straight away. You can close this page."
              : tone === "approved"
                ? "Everyone can see your building and your project page now."
                : "An admin looked at your project and asked for a change. Fix just that part, then send it again."}
          </p>

          <ol className={w.timeline}>
            <li className={w.tDone}><i>✓</i><b>Sent</b>{view?.draft?.submittedAt && <small><Time iso={view.draft.submittedAt} /></small>}</li>
            <li className={tone === "pending" ? w.tNow : tone === "approved" ? w.tDone : w.tBack}>
              <i>{tone === "pending" ? "…" : tone === "approved" ? "✓" : "!"}</i><b>{tone === "rejected" ? "Changes asked" : "In review"}</b>
            </li>
            <li className={tone === "approved" ? w.tDone : undefined}><i>{tone === "approved" ? "✓" : "3"}</i><b>Live in the city</b></li>
          </ol>

          {tone === "rejected" && (
            <div className={w.fixBox}>
              <p className={w.note}><b>Note from the admin:</b> {view?.reviewNote}</p>
              {fix.length > 0 && (
                <>
                  <p className={w.fixLead}>What to change:</p>
                  <div className={w.fixList}>
                    {fix.map((p) => (
                      <button key={p} onClick={() => startFix(PART_SCREEN[p])}>
                        <span>{PART_LABEL[p]}</span>Change it →
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className={w.statusBtns}>
            {tone === "approved" && view?.slug && <a className={s.green} href={`/city?open=studio&slug=${view.slug}`}>Open my project</a>}
            {tone === "approved" && view?.slug && <Link className={s.ghost} href={`/p/${view.slug}`}>See the public page</Link>}
            {tone === "rejected" && <button className={s.green} onClick={() => startFix(visible[0])}>Fix it now</button>}
            {tone === "pending" && <Link className={s.ghost} href="/city">Back to the city</Link>}
            {tone !== "rejected" && <button className={s.ghost} onClick={() => startFix(0)}>Make changes</button>}
            {tone === "approved" && <a className={s.ghost} href="/dashboard?new=1">+ Add another project</a>}
          </div>
          <Others />
        </div>
      ) : (
        <>
          <div className={w.head} ref={topRef} style={{ scrollMarginTop: 80 }}>
            <div>
              <h1 className={s.h1}>{fixing ? "Fix your project" : view?.live ? "Edit your project" : "Add your project"}</h1>
              <p className={s.lead} style={{ margin: 0 }}>
                {fixing ? "Only the parts the admin asked about are shown. Change them, then send it again." : flow === "auto" ? "Automatic: your AI agent does it all. Your project stays private until it's approved." : flow === "manual" ? "4 short screens, 2 steps each. Your project stays private until it's approved." : "Two ways to do it. Your project stays private until it's approved."}
              </p>
            </div>
            <div className={w.ways} aria-label="The four ways in">
              {ROUTES.map(([key, title]) => (
                <span key={key} className={routes[key] ? w.wayOn : undefined} title={routes[key] ? "Done" : "Not yet"}>{routes[key] ? "✓" : "○"} {title === "Upload" ? "PNG" : title}</span>
              ))}
            </div>
          </div>
          <Others />
          {fixing && view?.reviewNote && <p className={cx(w.note, w.fixNote)}><b>Note from the admin:</b> {view.reviewNote}</p>}
          {showState && <button className={w.link} style={{ marginTop: 12 }} onClick={() => setEditing(false)}>← Back to the status</button>}

          {flow === "choose" ? chooser : flow === "auto" ? autoView : (<>
          {!fixing && !view?.live && <p className={w.switch} style={{ margin: "12px 0 0", textAlign: "left" }}>Manual · <button className={w.link} onClick={() => setMode(null)}>change how you add it</button></p>}
          <ol className={w.progress} style={{ gridTemplateColumns: `repeat(${visible.length}, 1fr)` }}>
            {visible.map((i, n) => (
              <li key={SCREENS[i].key}>
                <button className={cx(screenDone[i] && w.pDone, i === screen && w.pOn)} onClick={() => go(i)}>
                  <i>{screenDone[i] ? "✓" : n + 1}</i>{SCREENS[i].title}
                </button>
              </li>
            ))}
          </ol>

          <div className={w.guide}>
            <img src={`/ui/mascot-${fixing ? "think" : screen === 0 && !prof.logo ? "wave" : cur.mascot}.webp`} alt="" />
            <div className={w.bubble}>
              <small>Screen {pos + 1} of {visible.length}</small>
              <p>{fixing ? FIX_SAY[screen] : (screen === 0 && !prof.logo ? "Hi! I'll walk you through it. " : "") + cur.say}</p>
            </div>
          </div>

          {screen === 0 && (
            <>
              {show("logo") && <Step n={1} title="Add your logo" done={!!prof.logo}>
                <p>Any PNG or JPG. If it has a plain background, we remove it for you. It goes on your building&apos;s roof.</p>
                <div className={w.row}>
                  {(logoPreview || (prof.logo as string)) && <img className={w.logo} src={logoPreview ?? (prof.logo as string)} alt="Your logo" />}
                  <label className={s.btn}>
                    {busy === "logo" ? "Saving…" : prof.logo ? "Upload a different logo" : "Upload your logo"}
                    <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ""; }} />
                  </label>
                </div>
                <p className={w.or}>No logo yet? Pick one for now:</p>
                <div className={w.presets}>
                  {LOGO_PRESETS.map((u) => (
                    <button key={u} type="button" className={cx(w.preset, w.presetLogo, prof.logo === u && w.presetOn)} onClick={() => pickLogoPreset(u)} disabled={busy === "logo"} aria-label="Use this logo">
                      <img src={u} alt="" />
                    </button>
                  ))}
                </div>
                <Msg at="logo" />
              </Step>}
              {show("banner") && <Step n={2} title="Add a banner" done={!!banner.ref}>
                <p>The wide cover at the top of your project page. A screenshot of your product works well.</p>
                {banner.url && <img className={w.banner} src={banner.url} alt="Your banner" />}
                <div className={w.row} style={{ marginTop: 10 }}>
                  <label className={s.btn}>
                    {busy === "banner" ? "Saving…" : banner.ref.startsWith("/api/img/") ? "Upload a different banner" : "Upload your banner"}
                    <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { try { await saveBanner({ dataUrl: await readFile(f) }); } catch (er) { say({ err: (er as Error).message }, "banner"); } } }} />
                  </label>
                </div>
                <p className={w.or}>No banner? Pick one:</p>
                <div className={w.presets}>
                  {BANNER_PRESETS.map((b) => (
                    <button key={b} type="button" className={cx(w.preset, w.presetBanner, banner.ref === b && w.presetOn)} onClick={() => saveBanner({ preset: b })} disabled={busy === "banner"} aria-label="Use this banner">
                      <img src={`/ui/${b}.webp`} alt="" />
                    </button>
                  ))}
                </div>
                <Msg at="banner" />
              </Step>}
            </>
          )}

          {screen === 1 && (
            <>
              <Step n={3} title="Pick a building" done={/\/sprites\/s-/.test(view?.draft?.art ?? "")}>
                <p>Ready-made buildings in the city&apos;s style. Your logo goes on the sign on the roof.</p>
                <div className={w.buildings}>
                  {buildings.map((b) => {
                    const on = (view?.draft?.art ?? "").includes(`/sprites/s-${b.id}-`);
                    return (
                      <button key={b.id} type="button" className={cx(w.bTile, on && w.bOn)} onClick={() => pickBuilding(b.id)} disabled={busy === "building"} title={b.fits}>
                        <span className={w.bImg}><picture>{b.avif ? <source srcSet={b.avif} type="image/avif" /> : null}<img src={b.img} alt="" loading="lazy" decoding="async" /></picture>{prof.logo ? <img className={w.bLogo} src={prof.logo as string} alt="" /> : null}</span>
                        <b>{on ? "✓ " : ""}{b.label}</b>
                        <small>{b.fits.split(", ").slice(0, 3).join(", ")}</small>
                      </button>
                    );
                  })}
                </div>
                <Msg at="building" />
              </Step>
              <Step n={4} title="Or use your own picture" done={!!routes.upload}>
                <ol className={w.how}>
                  <li>
                    <a className={s.ghost} href="/api/brief.pdf" download onClick={() => setTimeout(refresh, 2500)}>Download the brief (PDF)</a>
                    <span>It has the empty plot your building stands on and the rules.</span>
                  </li>
                  <li>
                    Open an image app (ChatGPT, Gemini or any other). Attach the PDF and your logo, and send this:
                    <div className={w.copyBox}><p>{IMAGE_PROMPT}</p><Copy text={IMAGE_PROMPT} /></div>
                  </li>
                  <li>
                    <label className={s.btn} style={{ opacity: busy === "upload" ? 0.5 : 1 }}>
                      {busy === "upload" ? "Checking…" : routes.upload ? "Upload a new picture" : "Upload your building"}
                      <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadBuilding(f); e.target.value = ""; }} />
                    </label>
                    <span>A white background is fine: we remove it for you.</span>
                  </li>
                </ol>
                <Msg at="upload" />
                {warnings.map((x) => <p key={x} className={s.note} style={{ color: "#7a5600" }}>⚠ {x}</p>)}
              </Step>
            </>
          )}

          {screen === 2 && (
            <>
              <Step n={5} title="Write your details" done={done.details}>
                <p>The name, one line about what it does, and its story are needed. The rest is optional.</p>
                {detailsForm}
              </Step>
              <Step n={6} title="Or let your AI write them" done={!!routes.mcp}>
                <p>Create a key, copy the message, paste it into Claude, Codex or any AI agent and answer its questions.</p>
                {keyBlock}
                <div className={`${w.copyBox} ${token ? "" : w.dim}`} style={{ marginTop: 12 }}>
                  <p>{detailsMsg}</p>
                  {token ? <Copy text={detailsMsg} big /> : <small>Create your key first</small>}
                </div>
                <div className={w.live}>
                  <span className={routes.mcp ? w.liveOn : undefined}>{routes.mcp ? "✓ Your AI is connected" : "● Waiting for your AI…"}</span>
                  <span className={done.details ? w.liveOn : undefined}>{done.details ? "✓ Your details are in" : "○ Your details"}</span>
                </div>
                {devBlock}
              </Step>
            </>
          )}

          {screen === 3 && (
            <>
              <Step n={7} title="Check how it looks" done={!!previewSrc}>
                {previewSrc ? (
                  <>
                    <div className={s.tabs}>
                      <button className={phone === "portrait" ? s.tabOn : undefined} onClick={() => setPhone("portrait")}>Phone</button>
                      <button className={phone === "landscape" ? s.tabOn : undefined} onClick={() => setPhone("landscape")}>Phone sideways</button>
                    </div>
                    <div className={s.previews}>
                      <div style={{ flex: "1 1 480px", minWidth: 0 }}><Device key={`d${sig}`} src={previewSrc} w={1280} h={800} max={600} /></div>
                      <div style={{ flex: `0 1 ${(phone === "portrait" ? 190 : 380) + 12}px`, minWidth: 0 }}>
                        {phone === "portrait" ? <Device key={`p${sig}`} src={previewSrc} w={390} h={844} max={190} /> : <Device key={`l${sig}`} src={previewSrc} w={844} h={390} max={380} />}
                      </div>
                    </div>
                  </>
                ) : (
                  <p>Your preview shows up here once you&apos;ve added a logo (screen 1).</p>
                )}
              </Step>
              <Step n={8} title="Send it for review" done={done.sent}>
                <p>An admin checks it, usually quickly. We&apos;ll show you here as soon as it&apos;s live.</p>
                <div className={w.row}>
                  <button className={s.green} onClick={submit} disabled={!view?.draft || status === "pending" || status === "approved" || busy === "submit"}>
                    {status === "pending" ? "Waiting for review" : status === "approved" ? "Live in the city" : busy === "submit" ? "Sending…" : "Send for review"}
                  </button>
                  {!done.details && status !== "approved" && (
                    <span className={s.note}>First add a tagline and a story. <button className={w.link} onClick={() => go(2)}>Go to screen 3</button></span>
                  )}
                </div>
                <Msg at="submit" />
              </Step>
            </>
          )}

          <div className={w.nav}>
            <button className={s.ghost} onClick={() => go(visible[pos - 1])} style={{ visibility: pos === 0 ? "hidden" : "visible" }}>← Back</button>
            {pos < visible.length - 1 && (
              <button className={s.green} onClick={() => go(visible[pos + 1])}>
                {`Next: ${SCREENS[visible[pos + 1]].title} →`}
              </button>
            )}
          </div>
          </>)}
        </>
      )}
    </Shell>
  );
}
