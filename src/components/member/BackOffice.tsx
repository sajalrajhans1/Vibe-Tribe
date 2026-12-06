"use client";

// v15: the admin back office. Overview numbers, the review queue, every building in the city (remove one), everyone
// with an account, recent world and clan chat (delete a message) and meetings (end one).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { QueueList, type QueueItem } from "./AdminQueue";
import Shell from "./Shell";
import Time from "./Time";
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

type Tab = "review" | "city" | "people" | "chat" | "meetings";

const cell: React.CSSProperties = { padding: "8px 10px", borderBottom: "1px solid rgba(20,33,42,0.08)", textAlign: "left", verticalAlign: "top", fontSize: 14 };
const head: React.CSSProperties = { ...cell, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.06em", color: "#5d6d76" };

export default function BackOffice({ data }: { data: BackOfficeData }) {
  const router = useRouter();
  const pending = data.queue.filter((q) => q.status === "pending").length;
  const [tab, setTab] = useState<Tab>(pending ? "review" : "city");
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

  const TABS: [Tab, string][] = [
    ["review", `Review queue${pending ? ` (${pending})` : ""}`],
    ["city", `City (${data.city.length})`],
    ["people", `People (${data.people.length})`],
    ["chat", "Chat"],
    ["meetings", `Meetings${data.meetings.some((m) => m.status === "live") ? " · live" : ""}`],
  ];
  const people = data.people.filter((p) => !q || `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Shell right={<><Link className={s.brand} href="/dashboard">My room</Link><Link className={s.brand} href="/city">The city</Link></>}>
      <h1 className={s.h1}>Back office</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10, margin: "8px 0 18px" }}>
        {data.stats.map((x) => (
          <div key={x.label} style={{ padding: "12px 14px", borderRadius: 14, background: "rgba(20,33,42,0.05)" }}>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{x.value}</div>
            <div style={{ fontSize: 13, color: "#5d6d76" }}>{x.label}</div>
          </div>
        ))}
      </div>
      <div className={s.tabs} role="tablist">
        {TABS.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? s.tabOn : ""} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>
      {err && <p className={s.error}>{err}</p>}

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
    </Shell>
  );
}
