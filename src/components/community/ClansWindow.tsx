"use client";

// v15: every company in the city is a clan. Browse the list, open one to read about it, join it (open join), then
// chat with its members, see who is in it and join or host its meetings.
import { useCallback, useEffect, useState } from "react";
import type { Profile } from "@/lib/types";
import { api, avatarSrc, icon, type Person } from "./client";
import { useCommunity, Window } from "./Community";
import g from "./game.module.css";
import c from "./community.module.css";

type Detail = {
  slug: string; profile: Profile; votes: number; members: (Person & { owner: boolean })[]; isMember: boolean; canRun: boolean;
  meeting: { id: string; title: string; host: string; startedAt: string; people: number } | null;
};

export default function ClansWindow({ slug: first, onClose }: { slug?: string; onClose: () => void }) {
  const { state } = useCommunity();
  const [slug, setSlug] = useState<string | undefined>(first);
  const [q, setQ] = useState("");
  if (slug) return <ClanDetail slug={slug} onBack={() => setSlug(undefined)} onClose={onClose} />;
  const list = state.clans.filter((k) => !q || `${k.name} ${k.category} ${k.owner ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Window title="Clans" onClose={onClose} wide>
      <p className={g.muted} style={{ marginTop: 0 }}>Every company in the city is a clan. Join one to chat with its people and hop into its meetings.</p>
      <div className={c.toolbar}>
        <input className={g.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clans" aria-label="Search clans" />
        <img src={icon("search")} alt="" width={40} height={40} />
      </div>
      {list.map((k) => (
        <button key={k.slug} className={g.row} style={{ width: "100%", textAlign: "left", cursor: "pointer" }} onClick={() => setSlug(k.slug)}>
          <span className={c.logo} style={{ width: 48, height: 48, borderRadius: 12, backgroundImage: k.logo ? `url(${k.logo})` : `url(${icon("clan")})`, borderColor: "#1b2540" }} />
          <span className={g.rowMain}>
            <span className={g.rowName} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {k.name}
              {state.mine.includes(k.slug) && <span className={`${g.pill} ${g.gold}`}>My clan</span>}
              {k.live && <span className={g.pill}>Live</span>}
            </span>
            <span className={g.rowSub} style={{ display: "block" }}>{k.category}{k.owner ? ` · ${k.owner}` : ""}</span>
          </span>
          <span className={g.stat} title="Members"><img src={icon("members")} alt="" />{k.members}</span>
          <span className={g.stat} title="Votes"><img src={icon("trophy")} alt="" />{k.votes}</span>
        </button>
      ))}
      {!list.length && <p className={g.muted}>No clan matches “{q}”.</p>}
    </Window>
  );
}

function ClanDetail({ slug, onBack, onClose }: { slug: string; onBack: () => void; onClose: () => void }) {
  const { state, refresh, openChat, openPerson, openProfile, joinMeeting, needAccount } = useCommunity();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const load = useCallback(async () => {
    const r = await api<Detail>(`/api/community/clans/${slug}`);
    if (r.ok) setD(r.data);
    else setErr(r.data.error ?? "Couldn't load this clan.");
  }, [slug]);
  useEffect(() => {
    load();
  }, [load]);

  async function act(body: Record<string, unknown>, after?: () => void) {
    setBusy(true);
    setErr(null);
    const r = await api("/api/community", body);
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Something went wrong.");
    await Promise.all([load(), refresh()]);
    after?.();
  }
  async function host() {
    setBusy(true);
    const r = await api<{ meeting: { id: string } }>("/api/community/meet", { slug, title });
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Couldn't start the meeting.");
    joinMeeting(r.data.meeting.id);
  }

  if (!d) return <Window title="Clan" onClose={onClose} onBack={onBack}>{err ? <p className={g.error}>{err}</p> : <p className={g.muted}>Loading…</p>}</Window>;
  const p = d.profile;
  const story = p.story.length > 260 ? p.story.slice(0, 257).trimEnd() + "…" : p.story;
  return (
    <Window title={p.name} onClose={onClose} onBack={onBack} wide>
      <div className={c.clanHead}>
        <span className={c.logo} style={{ backgroundImage: p.logo ? `url(${p.logo})` : `url(${icon("clan")})` }} />
        <div style={{ minWidth: 0 }}>
          <div className={c.clanName}>{p.name}</div>
          <div className={g.rowSub} style={{ whiteSpace: "normal" }}>{p.tagline}</div>
          <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
            <span className={g.stat}><img src={icon("members")} alt="" />{d.members.length} member{d.members.length === 1 ? "" : "s"}</span>
            <span className={g.stat}><img src={icon("trophy")} alt="" />{d.votes} votes</span>
          </div>
        </div>
      </div>
      <p className={c.story}>{story}</p>

      <div className={c.actions}>
        {d.isMember ? (
          <>
            <button className={g.btn} onClick={() => { onClose(); openChat(`clan:${slug}`); }}><img src={icon("chat")} alt="" width={22} height={22} /> Clan chat</button>
            {/* owners stay in their own clan */}
            {!d.members.some((m) => m.owner && m.id === state.me?.id) && (
              <button className={`${g.btn} ${g.red} ${g.small}`} disabled={busy} onClick={() => act({ action: "leave", slug })}>Leave</button>
            )}
          </>
        ) : (
          <button className={g.btn} disabled={busy} onClick={() => !needAccount(`Make a free account to join ${p.name}.`) && act({ action: "join", slug })}>
            <img src={icon("plus")} alt="" width={22} height={22} /> Join clan
          </button>
        )}
        <button className={`${g.btn} ${g.blue}`} onClick={() => openProfile(slug)}><img src={icon("info")} alt="" width={22} height={22} /> Full profile</button>
      </div>

      {/* meetings: join the live one, or (owner / admin) host one */}
      {d.meeting ? (
        <div className={c.meetCard}>
          <img src={icon("video")} alt="" />
          <div className={g.rowMain}>
            <div className={g.rowName}>{d.meeting.title}</div>
            <div className={g.rowSub} style={{ color: "#6b4b00" }}>Live now · hosted by {d.meeting.host} · {d.meeting.people} in the room</div>
          </div>
          {d.isMember || state.me?.admin ? (
            <button className={`${g.btn} ${g.red} ${g.small}`} onClick={() => joinMeeting(d.meeting!.id)}>Join meeting</button>
          ) : (
            <span className={g.muted}>Members only</span>
          )}
        </div>
      ) : d.canRun ? (
        <div className={c.meetCard} style={{ background: "linear-gradient(#e3f1ff, #c9e2ff)" }}>
          <img src={icon("calendar")} alt="" />
          <input className={g.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting topic (optional)" maxLength={80} aria-label="Meeting topic" />
          <button className={`${g.btn} ${g.small}`} disabled={busy} onClick={host}>Host meeting</button>
        </div>
      ) : null}

      {err && <p className={g.error}>{err}</p>}

      <p className={c.section}>Members</p>
      {d.members.length ? (
        d.members.map((m) => (
          <div key={m.id} className={g.row}>
            <button onClick={() => openPerson(m)} style={{ border: 0, background: "none", padding: 0, cursor: "pointer" }} aria-label={m.name}>
              <span className={`${g.avatar} ${m.online ? g.online : ""}`}><img src={avatarSrc(m.avatar)} alt="" /></span>
            </button>
            <div className={g.rowMain}>
              <div className={g.rowName} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                {m.name}
                {m.owner && <img src={icon("crown")} alt="Owner" title="Owner" width={22} height={22} />}
              </div>
              <div className={g.rowSub}>{m.owner ? "Owner" : m.online ? "Online" : "Member"}{m.bio ? ` · ${m.bio}` : ""}</div>
            </div>
            {d.canRun && !m.owner && m.id !== state.me?.id && (
              <button className={`${g.btn} ${g.red} ${g.small}`} disabled={busy} onClick={() => act({ action: "kick", slug, userId: m.id })}>Remove</button>
            )}
          </div>
        ))
      ) : (
        <p className={g.muted}>No members yet. Be the first to join!</p>
      )}
    </Window>
  );
}
