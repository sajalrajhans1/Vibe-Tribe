"use client";

// v15: friends: your friends (online first), requests waiting for you, and finding people by name.
import { useEffect, useState } from "react";
import { api, avatarSrc, dmChannel, icon, type Person } from "./client";
import { useCommunity, Window } from "./Community";
import g from "./game.module.css";
import c from "./community.module.css";

type Tab = "friends" | "requests" | "find";

export default function FriendsWindow({ tab: first = "friends", onClose }: { tab?: Tab; onClose: () => void }) {
  const { state, pulse, refresh, openChat, openPerson } = useCommunity();
  const [tab, setTab] = useState<Tab>(first);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Person[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const me = state.me!;
  const online = new Set(pulse?.friendsOnline ?? []);
  const friends = state.friends.filter((f) => f.status === "accepted").sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)) || a.name.localeCompare(b.name));
  const incoming = state.friends.filter((f) => f.incoming);
  const outgoing = state.friends.filter((f) => f.status === "pending" && !f.incoming);

  useEffect(() => {
    if (tab !== "find" || q.trim().length < 2) return setFound([]);
    const t = setTimeout(async () => {
      const r = await api<{ people: Person[] }>(`/api/community/people?q=${encodeURIComponent(q.trim())}`);
      if (r.ok) setFound(r.data.people);
    }, 250);
    return () => clearTimeout(t);
  }, [q, tab]);

  async function act(userId: string, op: "request" | "accept" | "decline" | "remove") {
    setBusy(userId);
    await api("/api/community", { action: "friend", userId, op });
    await refresh();
    setBusy(null);
  }

  const face = (p: Person, isOnline = p.online) => (
    <button onClick={() => openPerson(p)} style={{ border: 0, background: "none", padding: 0, cursor: "pointer" }} aria-label={p.name}>
      <span className={`${g.avatar} ${isOnline ? g.online : ""}`}><img src={avatarSrc(p.avatar)} alt="" /></span>
    </button>
  );

  return (
    <Window title="Friends" onClose={onClose}>
      <div className={g.tabs} role="tablist">
        {([["friends", "Friends"], ["requests", `Requests${incoming.length ? ` (${incoming.length})` : ""}`], ["find", "Find"]] as [Tab, string][]).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`${g.btn} ${g.small} ${tab === t ? g.yellow : g.blue}`} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>

      {tab === "friends" && (friends.length ? friends.map((f) => (
        <div key={f.id} className={g.row}>
          {face(f, online.has(f.id))}
          <div className={g.rowMain}>
            <div className={g.rowName}>{f.name}</div>
            <div className={g.rowSub}>{online.has(f.id) ? "Online" : "Offline"}{f.bio ? ` · ${f.bio}` : ""}</div>
          </div>
          <button className={`${g.btn} ${g.small}`} onClick={() => { onClose(); openChat(dmChannel(me.id, f.id)); }}>
            <img src={icon("mail")} alt="" width={20} height={20} /> Message
          </button>
        </div>
      )) : (
        <p className={g.muted}>No friends yet. Find people by name, or tap someone&apos;s name in the chat.
          <br /><br /><button className={`${g.btn} ${g.small}`} onClick={() => setTab("find")}>Find people</button></p>
      ))}

      {tab === "requests" && (
        <>
          {incoming.map((f) => (
            <div key={f.id} className={g.row}>
              {face(f)}
              <div className={g.rowMain}><div className={g.rowName}>{f.name}</div><div className={g.rowSub}>wants to be friends</div></div>
              <button className={`${g.btn} ${g.small}`} disabled={busy === f.id} onClick={() => act(f.id, "accept")}>Accept</button>
              <button className={`${g.btn} ${g.small} ${g.red}`} disabled={busy === f.id} onClick={() => act(f.id, "decline")}>Decline</button>
            </div>
          ))}
          {outgoing.length > 0 && <p className={c.section}>Sent</p>}
          {outgoing.map((f) => (
            <div key={f.id} className={g.row}>
              {face(f)}
              <div className={g.rowMain}><div className={g.rowName}>{f.name}</div><div className={g.rowSub}>waiting for them</div></div>
              <button className={`${g.btn} ${g.small} ${g.blue}`} disabled={busy === f.id} onClick={() => act(f.id, "remove")}>Cancel</button>
            </div>
          ))}
          {!incoming.length && !outgoing.length && <p className={g.muted}>No requests right now.</p>}
        </>
      )}

      {tab === "find" && (
        <>
          <div className={c.toolbar}>
            <input className={g.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name" aria-label="Find people" autoFocus />
            <img src={icon("search")} alt="" width={40} height={40} />
          </div>
          {found.map((p) => {
            const f = state.friends.find((x) => x.id === p.id);
            return (
              <div key={p.id} className={g.row}>
                {face(p)}
                <div className={g.rowMain}><div className={g.rowName}>{p.name}</div><div className={g.rowSub}>{p.bio || (p.online ? "Online" : "Offline")}</div></div>
                {f?.status === "accepted" ? <span className={g.muted}>Friends</span>
                  : f?.incoming ? <button className={`${g.btn} ${g.small}`} disabled={busy === p.id} onClick={() => act(p.id, "accept")}>Accept</button>
                  : f ? <span className={g.muted}>Requested</span>
                  : <button className={`${g.btn} ${g.small}`} disabled={busy === p.id} onClick={() => act(p.id, "request")}><img src={icon("plus")} alt="" width={20} height={20} /> Add</button>}
              </div>
            );
          })}
          {q.trim().length >= 2 && !found.length && <p className={g.muted}>No one called “{q.trim()}” yet.</p>}
        </>
      )}
    </Window>
  );
}
