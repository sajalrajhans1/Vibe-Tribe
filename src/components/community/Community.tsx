"use client";

// v15: the community layer over the city. A game-style HUD (chat, clans, friends and your player badge) opens the
// chat drawer and windows; all art is Skycastle (public/ui). Data comes from /api/community; a light pulse every 10 s
// keeps unread dots, friend requests and live meetings fresh.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, avatarSrc, icon, readMarks, type Person, type Pulse, type State } from "./client";
import ChatDrawer from "./ChatDrawer";
import ClansWindow from "./ClansWindow";
import FriendsWindow from "./FriendsWindow";
import MeetingRoom from "./MeetingRoom";
import g from "./game.module.css";
import c from "./community.module.css";

export type View =
  | { kind: "clans"; slug?: string }
  | { kind: "friends"; tab?: "friends" | "requests" | "find" }
  | { kind: "auth"; mode?: "join" | "login"; why?: string }
  | { kind: "me" }
  | null;

type Ctx = {
  state: State;
  pulse: Pulse | null;
  refresh: () => Promise<void>;
  open: (v: View) => void;
  openChat: (channel?: string) => void;
  openPerson: (p: Person) => void;
  openProfile: (slug: string) => void;
  joinMeeting: (id: string) => void;
  needAccount: (why: string) => boolean;
};
const CommunityCtx = createContext<Ctx | null>(null);
export const useCommunity = () => useContext(CommunityCtx)!;

const EMPTY: State = { me: null, clans: [], mine: [], friends: [] };

export default function Community({ onOpenProfile }: { onOpenProfile: (slug: string) => void }) {
  const [state, setState] = useState<State>(EMPTY);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [view, setView] = useState<View>(null);
  const [chat, setChat] = useState<{ open: boolean; channel: string }>({ open: false, channel: "global" });
  const [personOpen, setPersonOpen] = useState<Person | null>(null);
  const [meeting, setMeeting] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, number>>({});

  const refresh = useCallback(async () => {
    const r = await api<State>("/api/community");
    if (r.ok) setState(r.data);
  }, []);
  const beat = useCallback(async () => {
    const r = await api<Pulse>("/api/community/pulse");
    if (r.ok) setPulse(r.data);
  }, []);

  useEffect(() => {
    refresh();
    beat();
    setMarks(readMarks());
    const onRead = () => setMarks(readMarks());
    window.addEventListener("vt-read", onRead);
    const t = setInterval(() => document.visibilityState === "visible" && beat(), 10_000);
    return () => {
      clearInterval(t);
      window.removeEventListener("vt-read", onRead);
    };
  }, [refresh, beat]);

  const needAccount = useCallback(
    (why: string) => {
      if (state.me) return false;
      setView({ kind: "auth", mode: "join", why });
      return true;
    },
    [state.me],
  );

  const ctx: Ctx = useMemo(
    () => ({
      state, pulse, refresh, needAccount,
      open: (v) => setView(v),
      openChat: (channel = "global") => {
        setView(null);
        setChat({ open: true, channel });
      },
      openPerson: (p) => setPersonOpen(p),
      openProfile: (slug) => {
        setView(null);
        onOpenProfile(slug);
      },
      joinMeeting: (id) => {
        setView(null);
        setMeeting(id);
      },
    }),
    [state, pulse, refresh, needAccount, onOpenProfile],
  );

  // unread: channels whose newest message is past the one you last saw
  const unread = Object.entries(pulse?.latest ?? {}).filter(([ch, seq]) => seq > (marks[ch] ?? 0) && ch !== "global").length;
  const globalNew = (pulse?.latest?.global ?? 0) > (marks.global ?? 0);
  const live = pulse?.live?.[0];

  return (
    <CommunityCtx.Provider value={ctx}>
      {/* your player badge, or a free sign-up */}
      {state.me ? (
        <button className={c.player} onClick={() => setView({ kind: "me" })} aria-label="Your profile">
          <span className={`${g.avatar} ${g.online}`}><img src={avatarSrc(state.me.avatar)} alt="" /></span>
          <span className={c.name}>
            {state.me.name}
            <small>{state.mine.length ? `${state.mine.length} clan${state.mine.length > 1 ? "s" : ""}` : "No clan yet"}</small>
          </span>
        </button>
      ) : (
        <div className={c.player} style={{ padding: 4, background: "none", border: 0, boxShadow: "none" }}>
          <button className={`${g.btn} ${g.small}`} onClick={() => setView({ kind: "auth", mode: "join" })}>Play free</button>
          <button className={`${g.btn} ${g.small} ${g.blue}`} onClick={() => setView({ kind: "auth", mode: "login" })}>Sign in</button>
        </div>
      )}

      <nav className={c.hud} aria-label="Community">
        <button className={g.iconBtn} onClick={() => setChat((x) => ({ ...x, open: !x.open }))} aria-label="Chat">
          <img src={icon("chat")} alt="" />
          {unread > 0 ? <span className={g.badge}>{unread}</span> : globalNew && <span className={g.dot} />}
          <span className={g.label}>Chat</span>
        </button>
        <button className={g.iconBtn} onClick={() => setView({ kind: "clans" })} aria-label="Clans">
          <img src={icon("clan")} alt="" />
          <span className={g.label}>Clans</span>
        </button>
        <button className={g.iconBtn} onClick={() => (needAccount("Make a free account to add friends.") ? null : setView({ kind: "friends", tab: pulse?.requests ? "requests" : "friends" }))} aria-label="Friends">
          <img src={icon("friends")} alt="" />
          {!!pulse?.requests && <span className={g.badge}>{pulse.requests}</span>}
          <span className={g.label}>Friends</span>
        </button>
      </nav>

      {/* a meeting is live in one of your clans */}
      {live && !meeting && (
        <div className={c.liveBar}>
          <button className={`${g.btn} ${g.small} ${g.red}`} onClick={() => setMeeting(live.id)}>
            <img src={icon("video")} alt="" width={22} height={22} /> Join live meeting · {live.title}
          </button>
        </div>
      )}

      {chat.open && <ChatDrawer channel={chat.channel} onChannel={(ch) => setChat({ open: true, channel: ch })} onClose={() => setChat((x) => ({ ...x, open: false }))} />}

      {view?.kind === "clans" && <ClansWindow slug={view.slug} onClose={() => setView(null)} />}
      {view?.kind === "friends" && <FriendsWindow tab={view.tab} onClose={() => setView(null)} />}
      {view?.kind === "auth" && <AuthWindow mode={view.mode ?? "join"} why={view.why} onClose={() => setView(null)} />}
      {view?.kind === "me" && <MeWindow onClose={() => setView(null)} />}
      {personOpen && <PersonCard p={personOpen} onClose={() => setPersonOpen(null)} />}
      {meeting && <MeetingRoom id={meeting} onClose={() => { setMeeting(null); beat(); }} />}
    </CommunityCtx.Provider>
  );
}

// ---------- a centred game window ----------
export function Window({ title, onClose, onBack, wide, children }: { title: string; onClose: () => void; onBack?: () => void; wide?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className={c.overlay} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${g.panel} ${c.window} ${wide ? c.wide : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className={g.ribbon}><h2 className={g.title}>{title}</h2></div>
        {onBack && <button className={c.back} onClick={onBack} aria-label="Back" />}
        <button className={c.close} onClick={onClose} aria-label="Close" />
        <div className={c.body}>{children}</div>
      </div>
    </div>
  );
}

// ---------- free account: sign up or sign in ----------
function AuthWindow({ mode: first, why, onClose }: { mode: "join" | "login"; why?: string; onClose: () => void }) {
  const { refresh } = useCommunity();
  const [mode, setMode] = useState(first);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = mode === "join" ? await api("/api/auth/join", f) : await api("/api/auth/password", { email: f.email, password: f.password });
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Something went wrong.");
    await refresh();
    onClose();
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Window title={mode === "join" ? "Join free" : "Welcome back"} onClose={onClose}>
      <form onSubmit={submit}>
        {why && <p className={g.muted} style={{ marginTop: 0 }}>{why}</p>}
        {mode === "join" && (
          <label className={g.field}>Your name<input className={g.input} value={f.name} onChange={set("name")} required maxLength={80} autoComplete="name" /></label>
        )}
        <label className={g.field}>Email<input className={g.input} type="email" value={f.email} onChange={set("email")} required autoComplete="email" /></label>
        <label className={g.field}>
          Password
          <input className={g.input} type="password" value={f.password} onChange={set("password")} required minLength={mode === "join" ? 8 : 1} autoComplete={mode === "join" ? "new-password" : "current-password"} />
        </label>
        <button className={`${g.btn} ${g.wide}`} disabled={busy}>{busy ? "One moment…" : mode === "join" ? "Create free account" : "Sign in"}</button>
        {err && <p className={g.error}>{err}</p>}
        <p className={g.muted} style={{ textAlign: "center", marginBottom: 0 }}>
          {mode === "join" ? (
            <>Have an account? <a href="#" onClick={(e) => { e.preventDefault(); setMode("login"); }}>Sign in</a></>
          ) : (
            <>New here? <a href="#" onClick={(e) => { e.preventDefault(); setMode("join"); }}>Join free</a> · <a href="/login">I have an access code</a></>
          )}
        </p>
        {mode === "join" && <p className={g.muted} style={{ textAlign: "center", fontSize: 13 }}>Free to chat, join clans and make friends. Listing your own company building is $10.</p>}
      </form>
    </Window>
  );
}

// ---------- your profile: badge and bio ----------
function MeWindow({ onClose }: { onClose: () => void }) {
  const { state, refresh } = useCommunity();
  const me = state.me!;
  const [avatar, setAvatar] = useState(me.avatar);
  const [bio, setBio] = useState(me.bio);
  const [busy, setBusy] = useState(false);
  const AV = ["rocket", "bolt", "crown", "leaf", "flame", "star", "gem", "planet", "anchor", "compass", "mountain", "gear", "coffee", "brush", "note", "controller"];
  async function save() {
    setBusy(true);
    await api("/api/community", { action: "profile", avatar, bio });
    await refresh();
    setBusy(false);
    onClose();
  }
  return (
    <Window title="Your profile" onClose={onClose}>
      <p className={c.section} style={{ marginTop: 0 }}>Pick your badge</p>
      <div className={c.avatars}>
        {AV.map((a) => (
          <button key={a} className={a === avatar ? c.picked : ""} onClick={() => setAvatar(a)} aria-label={a}><img src={avatarSrc(a)} alt="" /></button>
        ))}
      </div>
      <label className={g.field}>About you<input className={g.input} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} placeholder="What are you building?" /></label>
      <div className={c.actions}>
        <button className={g.btn} onClick={save} disabled={busy}>Save</button>
        {me.listed ? <a className={`${g.btn} ${g.blue}`} href="/dashboard">My company</a> : <a className={`${g.btn} ${g.yellow}`} href="/join">List your company</a>}
        {me.admin && <a className={`${g.btn} ${g.blue}`} href="/admin">Back office</a>}
        <button className={`${g.btn} ${g.red}`} onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); location.reload(); }}>Sign out</button>
      </div>
    </Window>
  );
}

// ---------- tap a name: their badge, add friend, message ----------
function PersonCard({ p, onClose }: { p: Person; onClose: () => void }) {
  const { state, refresh, openChat, needAccount } = useCommunity();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const me = state.me;
  const f = state.friends.find((x) => x.id === p.id);
  async function act(op: "request" | "accept" | "remove") {
    if (needAccount("Make a free account to add friends.")) return onClose();
    setBusy(true);
    const r = await api<{ status?: string }>("/api/community", { action: "friend", userId: p.id, op });
    setBusy(false);
    setNote(r.ok ? (r.data.status === "pending" ? "Friend request sent!" : r.data.status === "accepted" ? "You're friends now!" : "Removed.") : r.data.error ?? "Something went wrong.");
    refresh();
  }
  return (
    <div className={c.overlay} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${g.panel} ${c.personCard}`}>
        <button className={c.close} onClick={onClose} aria-label="Close" style={{ top: -36, right: -30 }} />
        <div className={`${g.avatar} ${p.online ? g.online : ""} ${c.big}`}><img src={avatarSrc(p.avatar)} alt="" /></div>
        <div className={c.clanName}>{p.name}</div>
        {p.admin && <span className={`${g.pill} ${g.gold}`}>Admin</span>}
        {p.bio && <p className={c.story} style={{ marginTop: 8 }}>{p.bio}</p>}
        <p className={g.muted} style={{ margin: "6px 0 12px" }}>{p.online ? "Online now" : "Offline"}</p>
        {me?.id !== p.id && (
          <div className={c.actions} style={{ justifyContent: "center" }}>
            {f?.status === "accepted" ? (
              <>
                <button className={g.btn} onClick={() => { onClose(); openChat(`dm:${[me!.id, p.id].sort().join(":")}`); }}>Message</button>
                <button className={`${g.btn} ${g.red} ${g.small}`} onClick={() => act("remove")} disabled={busy}>Unfriend</button>
              </>
            ) : f?.incoming ? (
              <button className={g.btn} onClick={() => act("accept")} disabled={busy}>Accept friend</button>
            ) : f ? (
              <button className={`${g.btn} ${g.blue}`} disabled>Request sent</button>
            ) : (
              <button className={g.btn} onClick={() => act("request")} disabled={busy}><img src={icon("plus")} alt="" width={22} height={22} /> Add friend</button>
            )}
          </div>
        )}
        {note && <p className={g.muted}>{note}</p>}
      </div>
    </div>
  );
}
