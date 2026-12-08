"use client";

// v15: the admin back office. Overview numbers, the review queue, every building in the city (remove one), everyone
// with an account, recent world and clan chat (delete a message) and meetings (end one).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QueueList, type QueueItem } from "./AdminQueue";
import b from "./backoffice.module.css";
import Time from "./Time";
import SignOut from "@/components/shell/SignOut";
import s from "./member.module.css";

export type BackOfficeData = {
  stats: { label: string; value: number | string }[];
  queue: QueueItem[];
  open: [number, number][];
  city: { id: string; slug: string; name: string; owner: string; cell: string; votes: number; members: number; seeded: boolean; approvedAt: string | null }[];
  people: { id: string; name: string; email: string; role: string; via: string; listed: boolean; createdAt: string; lastSeenAt: string | null; online: boolean; clans: number; friends: number }[];
  chat: { id: string; channel: string; user: string; body: string; at: string }[];
  meetings: { id: string; title: string; clan: string; host: string; status: string; startedAt: string; endedAt: string | null; people: number }[];
};

const TONES = ["#10b981", "#3b82f6", "#8b5cf6", "#f59e0b", "#ef4444", "#14b8a6", "#6366f1", "#f97316", "#ec4899"];
const STAT_ICON: Record<string, string> = {
  people: "👥", "online now": "🟢", "companies listed": "🏢", "buildings in the city": "🏙️", "waiting for review": "⏳",
  "clan memberships": "🤝", friendships: "💛", "messages today": "💬", "live meetings": "🎥",
};

type Tab = "overview" | "review" | "city" | "people" | "chat" | "meetings";

const cell: React.CSSProperties = { padding: "8px 10px", borderBottom: "1px solid rgba(20,33,42,0.08)", textAlign: "left", verticalAlign: "top", fontSize: 14 };
const head: React.CSSProperties = { ...cell, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.06em", color: "#5d6d76" };

export default function BackOffice({ data, sandbox = false }: { data: BackOfficeData; sandbox?: boolean }) {
  const router = useRouter();
  const pending = data.queue.filter((q) => q.status === "pending").length;
  const [tab, setTab] = useState<Tab>(pending ? "review" : "overview");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");

  async function call(key: string, url: string, body?: unknown, method = "POST") {
    setBusy(key);
    setErr(null);
    const r = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    setBusy(null);
    if (!r.ok) setErr((await r.json().catch(() => ({}))).error ?? "Something went wrong.");
    router.refresh();
  }

  // v18: a dashboard of its own: a sidebar of sections (with counts), the page on the right
  const TABS: [Tab, string, string | number | null, string][] = [
    ["overview", "Overview", null, "How the city is doing, at a glance."],
    ["review", "Review queue", pending || null, "Approving puts the draft live on the chosen plot."],
    ["city", "City", data.city.length, "Every building on the map."],
    ["people", "People", data.people.length, "Everyone with an account."],
    ["chat", "Chat", data.chat.length || null, "The newest messages in the world chat and every clan chat."],
    ["meetings", "Meetings", data.meetings.some((m) => m.status === "live") ? "live" : null, "Live and past meetings."],
  ];
  const ICON: Record<Tab, string> = {
    overview: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", review: "M9 12l2 2 4-4M12 3a9 9 0 100 18 9 9 0 000-18z",
    city: "M4 21V9l5-3v15M9 21V4l11 4v13M3 21h18", people: "M16 19v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M9 10a3 3 0 100-6 3 3 0 000 6zM22 19v-1a4 4 0 00-3-3.9M16 4.1a3 3 0 010 5.8",
    chat: "M21 12a8 8 0 01-11.6 7.1L4 20l1-4.4A8 8 0 1121 12z", meetings: "M15 10l5-3v10l-5-3M3 7h12v10H3z",
  };
  const cur = TABS.find((t) => t[0] === tab)!;
  // overview charts
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400_000), day = d.toISOString().slice(0, 10);
    return { day, label: i % 2 ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), n: data.people.filter((p) => p.createdAt.startsWith(day)).length };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.n));
  const top = [...data.city].sort((x, y) => y.votes - x.votes).slice(0, 6);
  const maxVotes = Math.max(1, ...top.map((r) => r.votes));
  const people = data.people.filter((p) => !q || `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className={b.app}>
      <aside className={b.side}>
        <div className={b.logo}><img src="/ui/app-1.webp" alt="" /><div><b>Vibe Tribe</b><small>{sandbox ? "JUDGES' BACK OFFICE" : "BACK OFFICE"}</small></div></div>
        <nav className={b.nav} role="tablist">
          {TABS.map(([t, label, n]) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? b.on : undefined} onClick={() => setTab(t)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[t]} /></svg>
              {label}{n !== null && <span className={b.count}>{n}</span>}
            </button>
          ))}
        </nav>
        <div className={b.foot}>
          <Link href="/city">The city</Link>
          <Link href="/dashboard">My room</Link>
          <button onClick={() => router.refresh()}>Refresh</button>
          <SignOut>Sign out</SignOut>
        </div>
      </aside>
      <main className={b.main}>
      <h1 className={b.h1}>{cur[1]}</h1>
      <p className={b.sub}>{cur[3]}</p>
      {err && <p className={s.error}>{err}</p>}
      {tab === "overview" && (
        <>
          <div className={b.stats}>
            {data.stats.map((x, i) => (
              <div key={x.label} className={b.stat} style={{ ["--c" as string]: TONES[i % TONES.length] }}>
                <i aria-hidden>{STAT_ICON[x.label] ?? "•"}</i>
                <span>{x.label}</span>
                <b>{x.value}</b>
              </div>
            ))}
          </div>
          <div className={b.two}>
            <div className={b.card}>
              <h2>Sign-ups <small>last 14 days</small></h2>
              <div className={b.chart}>
                {days.map((d) => (
                  <div key={d.day} title={`${d.day}: ${d.n}`}>
                    <i style={{ height: `${Math.max(4, (d.n / maxDay) * 100)}%` }} className={d.n ? undefined : b.zero} />
                    <small>{d.label}</small>
                  </div>
                ))}
              </div>
            </div>
            <div className={b.card}>
              <h2>Top projects <small>by votes</small></h2>
              {top.map((r, i) => (
                <div key={r.id} className={b.barRow}>
                  <span>{r.name}</span>
                  <div><i style={{ width: `${Math.max(3, (Math.max(0, r.votes) / maxVotes) * 100)}%`, background: TONES[i % TONES.length] }} /></div>
                  <b>{r.votes}</b>
                </div>
              ))}
            </div>
          </div>
          <div className={b.two} style={{ marginTop: "1.1rem" }}>
            <div className={b.card}>
              <h2>Newest people</h2>
              {[...data.people].sort((x, y) => y.createdAt.localeCompare(x.createdAt)).slice(0, 6).map((p, i) => (
                <div key={p.id} className={b.line}>
                  <span className={b.dot} style={{ background: TONES[i % TONES.length] }}>{p.name.slice(0, 1).toUpperCase()}</span>
                  <div><b>{p.name}{p.role === "admin" && <em className={b.tagAdmin}>admin</em>}</b><small>{p.email}</small></div>
                  <Time iso={p.createdAt} />
                </div>
              ))}
            </div>
            <div className={b.card}>
              <h2>Review queue <small>{pending ? `${pending} waiting` : "all clear"}</small></h2>
              {data.queue.length ? data.queue.slice(0, 6).map((q) => (
                <div key={q.id} className={b.line} style={{ cursor: "pointer" }} onClick={() => setTab("review")}>
                  <span className={b.dot} style={{ background: q.status === "pending" ? "#f59e0b" : q.status === "approved" ? "#10b981" : "#94a3b8" }}>{(q.profile.name || "?").slice(0, 1).toUpperCase()}</span>
                  <div><b>{q.profile.name || q.slug}</b><small>{q.owner}</small></div>
                  <em className={`${b.chip} ${b[q.status] ?? ""}`}>{q.status === "pending" ? "waiting" : q.status}</em>
                </div>
              )) : <p className={s.note}>Nothing submitted yet.</p>}
            </div>
          </div>
        </>
      )}
      <div className={tab === "overview" ? undefined : b.card}>

      {tab === "review" && (
        <>
          <p className={s.lead}>Approving puts the draft live on the chosen plot; visitors keep the last approved version until then.</p>
          <QueueList items={data.queue} open={data.open} />
        </>
      )}

      {tab === "city" && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={head}>Building</th><th style={head}>Owner</th><th style={head}>Plot</th><th style={head}>Votes</th><th style={head}>Clan</th><th style={head}>Live since</th><th style={head} /></tr></thead>
            <tbody>
              {data.city.map((r) => (
                <tr key={r.id}>
                  <td style={cell}><Link href={`/p/${r.slug}`}>{r.name}</Link>{r.seeded && <small style={{ color: "#5d6d76" }}> · founding brand</small>}</td>
                  <td style={cell}>{r.owner}</td>
                  <td style={cell}>{r.cell}</td>
                  <td style={cell}>{r.votes}</td>
                  <td style={cell}>{r.members} member{r.members === 1 ? "" : "s"}</td>
                  <td style={cell}>{r.approvedAt ? <Time iso={r.approvedAt} /> : "—"}</td>
                  <td style={cell}>
                    <button className={s.ghost} disabled={busy === r.id}
                      onClick={() => confirm(`Take ${r.name} out of the city? Its plot frees up; the owner keeps their draft.`) && call(r.id, "/api/admin/review", { action: "remove", roomId: r.id })}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "people" && (
        <>
          <input className={s.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names or emails" style={{ marginBottom: 10 }} />
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={head}>Name</th><th style={head}>Email</th><th style={head}>Account</th><th style={head}>Clans</th><th style={head}>Friends</th><th style={head}>Joined</th><th style={head}>Last seen</th></tr></thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.id}>
                    <td style={cell}>{p.online && <span title="Online" style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, background: "#1fb46a", marginRight: 6 }} />}{p.name}</td>
                    <td style={cell}>{p.email}</td>
                    <td style={cell}>{p.role === "admin" ? "Admin" : p.listed ? "Company (listed)" : "Free"}{p.via === "code" ? " · access code" : ""}</td>
                    <td style={cell}>{p.clans}</td>
                    <td style={cell}>{p.friends}</td>
                    <td style={cell}><Time iso={p.createdAt} /></td>
                    <td style={cell}>{p.lastSeenAt ? <Time iso={p.lastSeenAt} /> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "chat" && (
        <>
          <p className={s.lead}>The newest messages in the world chat and every clan chat (friends&apos; messages stay private).</p>
          {data.chat.length ? data.chat.map((m) => (
            <div key={m.id} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "8px 0", borderBottom: "1px solid rgba(20,33,42,0.08)" }}>
              <small style={{ flex: "none", width: 130, color: "#5d6d76" }}>{m.channel === "global" ? "World" : m.channel.replace("clan:", "Clan · ")}</small>
              <div style={{ flex: 1, minWidth: 0 }}><b>{m.user}</b> <small style={{ color: "#5d6d76" }}><Time iso={m.at} /></small><div style={{ overflowWrap: "anywhere" }}>{m.body}</div></div>
              <button className={s.ghost} disabled={busy === m.id} onClick={() => call(m.id, `/api/community/chat?id=${m.id}`, undefined, "DELETE")}>Delete</button>
            </div>
          )) : <p className={s.note}>No messages yet.</p>}
        </>
      )}

      {tab === "meetings" && (
        data.meetings.length ? data.meetings.map((m) => (
          <div key={m.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderBottom: "1px solid rgba(20,33,42,0.08)" }}>
            <div style={{ flex: 1 }}>
              <b>{m.title}</b> <small style={{ color: "#5d6d76" }}>· {m.clan} · hosted by {m.host}</small>
              <div style={{ fontSize: 13, color: "#5d6d76" }}>
                {m.status === "live" ? <>Live now · {m.people} in the room · started <Time iso={m.startedAt} /></> : <>Ended <Time iso={m.endedAt ?? m.startedAt} /></>}
              </div>
            </div>
            {m.status === "live" && <button className={s.ghost} disabled={busy === m.id} onClick={() => call(m.id, `/api/community/meet/${m.id}`, { action: "end" })}>End meeting</button>}
          </div>
        )) : <p className={s.note}>No meetings yet. Company owners (and admins) host them from their clan.</p>
      )}
      </div>
      </main>
    </div>
  );
}
