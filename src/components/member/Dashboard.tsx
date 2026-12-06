"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { draftView } from "@/lib/drafts";
import Shell from "./Shell";
import Time from "./Time";
import s from "./member.module.css";
import type { Receipt } from "@/lib/auth";
import { MOTION_HELP, MOTIONS } from "@/lib/types";

type View = ReturnType<typeof draftView>;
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

const STATUS: Record<string, string> = { draft: "Draft", pending: "Waiting for review", approved: "Approved", rejected: "Sent back" };

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={s.ghost} style={{ minHeight: 32, padding: "0 12px", fontSize: 13 }}
      onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>
      {done ? "Copied" : "Copy"}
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

const MONEY = (cents: number, cur: string) => new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(cents / 100);
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function Dashboard({ user, initial, initialKeys }: {
  user: { name: string; email: string; admin: boolean; receipt: Receipt | null; viaCode: boolean }; initial: View | null; initialKeys: Key[];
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
    say({ ok: "Your building is in the draft. Check the preview below." }, "upload");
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
    say({ ok: "Submitted. An admin will place your room or send it back with a note." }, "submit");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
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

  return (
    <Shell
      right={
        <>
          {user.admin && <Link className={s.brand} href="/admin">Review queue</Link>}
          <Link className={s.brand} href={view?.live ? `/p/${view.slug}` : "/"}>{view?.live ? "My room" : "The city"}</Link>
          <button className={s.brand} style={{ border: 0, cursor: "pointer", fontFamily: "inherit" }} onClick={logout}>Sign out</button>
        </>
      }
    >
      <div className={s.row} style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1 className={s.h1}>{view?.draft?.profile.name || user.name}&apos;s room</h1>
          <p className={s.lead} style={{ marginBottom: 0 }}>
            A private draft only you and the admins can see. {view?.live ? "Visitors keep seeing your last approved version until the next one is approved." : "It goes into the city once an admin approves it."}
          </p>
        </div>
        <span className={`${s.pill} ${s[status] ?? ""}`}>{STATUS[status] ?? status}</span>
      </div>
      {status === "rejected" && view?.reviewNote && <p className={s.error}><b>Note from the admin:</b> {view.reviewNote}</p>}
      <p className={s.membership}>
        <span className={s.tickOn}>✓</span> Member · room listed
        {user.receipt ? (
          <> · {MONEY(user.receipt.amount, user.receipt.currency)} paid {DAY.format(new Date(user.receipt.at))} · receipt <code>{user.receipt.id}</code> <small>(simulated)</small></>
        ) : user.viaCode ? <> · included with your access code</> : null}
      </p>

      <div className={s.section} style={{ borderTop: 0 }}>
        <h2 className={s.h2}>Four ways in</h2>
        <div className={s.routes}>
          {ROUTES.map(([key, title, waiting]) => {
            const at = view?.routes?.[key];
            return (
              <div key={key} className={`${s.route} ${at ? s.ticked : ""}`}>
                <b><span className={s.tick} aria-hidden>✓</span>{title}</b>
                <small className={!at && (key === "mcp" || key === "api") ? s.waiting : undefined}>{at ? <Time iso={at} prefix="Used " /> : waiting}</small>
              </div>
            );
          })}
        </div>
      </div>

      <div className={s.section}>
        <h2 className={s.h2}>Connect your agent</h2>
        <p className={s.note} style={{ marginTop: 0 }}>Make an API key, add the MCP server to your agent, then ask it to “build my Vibe Tribe room”. It reads the brief, asks you the questions, makes the building and submits it.</p>
        <div className={s.row} style={{ marginBottom: 12 }}>
          <button className={s.btn} onClick={newKey} disabled={busy === "key"}>{busy === "key" ? "Creating…" : "Create API key"}</button>
          {keys.map((x) => (
            <span key={x.id} className={s.pill} style={{ textTransform: "none" }}>
              {x.prefix}…{x.lastUsedAt ? <Time iso={x.lastUsedAt} prefix=" · used " /> : " · not used yet"}
              <button onClick={() => revoke(x.id)} style={{ border: 0, background: "none", cursor: "pointer", color: "#8a1f17", fontWeight: 700 }} aria-label={`Revoke ${x.prefix}`}>×</button>
            </span>
          ))}
        </div>
        {token && (
          <p className={s.ok}>
            Your new key is in the snippets below. Copy it now: it is shown only once. <code style={{ wordBreak: "break-all" }}>{token}</code>
          </p>
        )}
        <Msg at="key" />
        <div className={s.tabs} style={{ marginTop: 12 }}>
          {([["claude", "Claude Code"], ["gemini", "Gemini CLI"], ["codex", "Codex"], ["curl", "curl"]] as const).map(([id, label]) => (
            <button key={id} className={tab === id ? s.tabOn : undefined} onClick={() => setTab(id)}>{label}</button>
          ))}
          <span style={{ flex: 1 }} />
          <Copy text={snippets[tab].replace(/^(\/\/|#) ~.*\n/, "")} />
        </div>
        <code className={s.code}>{snippets[tab]}</code>
      </div>

      <div className={s.section}>
        <div className={s.grid2}>
          <div>
            <h2 className={s.h2}>The PDF brief</h2>
            <p className={s.note} style={{ marginTop: 0 }}>The template at its original size, the art rules, the questions and a prompt for an image model.</p>
            <a className={s.ghost} href="/api/brief.pdf" download onClick={() => setTimeout(refresh, 2500)}>Download the brief (PDF)</a>
          </div>
          <div>
            <h2 className={s.h2}>Upload your building</h2>
            <p className={s.note} style={{ marginTop: 0 }}>A transparent PNG built on the <a href="/api/template.png" target="_blank">template</a>, 512–4096 px, up to 8 MB.</p>
            <label className={s.btn} style={{ opacity: busy === "upload" ? 0.5 : 1 }}>
              {busy === "upload" ? "Checking…" : "Choose a PNG"}
              <input type="file" accept="image/png" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
            </label>
            <Msg at="upload" />
            {warnings.map((w) => <p key={w} className={s.note} style={{ color: "#7a5600" }}>⚠ {w}</p>)}
          </div>
        </div>
      </div>

      <form className={s.section} onSubmit={save} onChange={() => (dirty.current = true)}>
        <h2 className={s.h2}>Profile</h2>
        <div className={s.grid2}>
          {FIELDS.map(([key, label, hint, long]) => (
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
        <button className={s.ghost} disabled={busy === "save"}>{busy === "save" ? "Saving…" : "Save draft"}</button>
        <Msg at="profile" />
      </form>

      <div className={s.section}>
        <div className={s.row} style={{ justifyContent: "space-between" }}>
          <h2 className={s.h2}>Preview</h2>
          <div className={s.tabs}>
            <button className={phone === "portrait" ? s.tabOn : undefined} onClick={() => setPhone("portrait")}>Phone portrait</button>
            <button className={phone === "landscape" ? s.tabOn : undefined} onClick={() => setPhone("landscape")}>Phone landscape</button>
          </div>
        </div>
        {previewSrc ? (
          <div className={s.previews}>
            <div style={{ flex: "1 1 520px", minWidth: 0 }}><Device key={`d${sig}`} src={previewSrc} w={1280} h={800} max={640} /></div>
            <div style={{ flex: `0 1 ${(phone === "portrait" ? 210 : 420) + 12}px`, minWidth: 0 }}>
              {phone === "portrait" ? <Device key={`p${sig}`} src={previewSrc} w={390} h={844} max={210} /> : <Device key={`l${sig}`} src={previewSrc} w={844} h={390} max={420} />}
            </div>
          </div>
        ) : (
          <p className={s.note}>Your preview appears once your draft exists: save the profile, upload art, or let your agent start.</p>
        )}
      </div>

      <div className={s.section}>
        <div className={s.row}>
          <button className={s.green} onClick={submit} disabled={!view?.draft || status === "pending" || status === "approved" || busy === "submit"}>
            {status === "pending" ? "Waiting for review" : status === "approved" ? "Live in the city" : busy === "submit" ? "Submitting…" : "Submit for review"}
          </button>
          {status !== "approved" && <span className={s.note}>Needs at least a tagline and a story.</span>}
        </div>
        <Msg at="submit" />
      </div>
    </Shell>
  );
}
