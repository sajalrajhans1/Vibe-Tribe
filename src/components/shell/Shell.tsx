"use client";
// v16: everything over the city. A quiet glass HUD (projects pill, profile, chat tab, Hub, messages and one primary
// button that follows who you are), the left chat panel, and the full-screen mac windows: Browse Projects, the
// project page (owners), Community Hub and the Vibe Center. The city talks to it with window events:
//   "vt-open" {screen}  opens a screen (a building click opens that project in Browse Projects)
//   "vt-me"   {signedIn} tells the city who's here (the ring reads VIBE CENTER once you're signed in)
//   "vt-voted" {slug, votes} after a vote, so the building can grow or shrink
//   "vt-gate" "build"     a guest tapped something that needs an account: the sign-up popup (see Gate below)
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, readMarks, type Pulse } from "@/components/community/client";
import ChatThread from "./Chat";
import { Glass, Icon, Seg, cx, u, usePresence } from "./kit";
import Browse from "./Browse";
import Studio from "./Studio";
import Hub from "./Hub";
import Center from "./Center";
import MeetingRoom from "./MeetingRoom";
import Tour from "./Tour";

export type Owned = { slug: string; name: string; logo: string | null; accent: string; stats?: { rep: number; up: number; down: number; members: number; active: number } };
export type Me = {
  id: string; name: string; avatar: string; banner: string; headline: string; bio: string; links: { label: string; url: string }[]; location: string;
  online: boolean; admin: boolean; joinedAt: string; rep: number; level: 0 | 1 | 2; levelName: string; friends: number; hearts: number; projects: string[];
  email: string; listed: boolean; avatarRef: string; bannerRef: string; bells: string[]; owned: Owned[];
  // v18.3: a project not in the city yet (being made, waiting for review, or sent back)
  progress: { slug: string; name: string; status: string; sentBack: boolean } | null;
};
export type Card = {
  slug: string; name: string; tagline: string; category: string; logo: string | null; accent: string; image: string | null; banner: string; about: string;
  location: string; owner: { id: string | null; name: string; avatar: string | null } | null; verified: boolean; rep: number; up: number; down: number;
  members: number; votes: number; joined: boolean; myVote: number; mine: boolean; approvedAt: string | null;
};
export type Rules = { project: { label: string; value: string }[]; builder: { label: string; value: string }[] };
export type Screen =
  | { kind: "browse"; slug?: string }
  | { kind: "studio"; slug?: string; tab?: string }
  | { kind: "hub"; tab?: string; id?: string; dm?: string }
  | { kind: "center" }
  | null;

type Ctx = {
  me: Me | null; ready: boolean; projects: Card[]; rules: Rules | null; pulse: Pulse | null; marks: Record<string, number>;
  refresh: () => Promise<void>; open: (s: Screen) => void; openChat: (channel?: string) => void; joinMeeting: (id: string) => void;
  needAccount: (kind?: GateKind) => boolean; toast: (t: string) => void; setProjects: React.Dispatch<React.SetStateAction<Card[]>>;
};
const ShellCtx = createContext<Ctx | null>(null);

/**
 * v16.9: what a guest tried to do. Instead of being sent straight to sign-up, they see a small popup with a mascot
 * scene for that kind of thing, and choose: sign up, or keep exploring.
 */
export type GateKind = "join" | "chat" | "friends" | "meet" | "build" | "vote";
const GATES: Record<GateKind, { img: string; title: string; text: string }> = {
  join: { img: "join", title: "Join the community", text: "Make a free account to join project communities, follow their news and talk with the team." },
  chat: { img: "chat", title: "Say hello", text: "Make a free account to chat with builders and join the discussion on any project." },
  friends: { img: "friends", title: "Make friends in the city", text: "Make a free account to add friends, send messages, heart profiles and set up your own profile." },
  meet: { img: "meet", title: "Join the meeting", text: "Make a free account to join live meetings and save your seat for the ones coming up." },
  build: { img: "build", title: "Put your project on the map", text: "Make a free account to give your project its own building in the city." },
  vote: { img: "account", title: "Make your vote count", text: "Make a free account to upvote projects and comments, and help the best work rise." },
};

function Gate({ kind, onClose, onAuth }: { kind: GateKind | null; onClose: () => void; onAuth: (mode: "signin" | "signup") => void }) {
  const [mounted, leaving] = usePresence(!!kind, 260);
  const [last, setLast] = useState<GateKind>("join");
  if (kind && kind !== last) setLast(kind);
  useEffect(() => {
    if (!kind) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [kind, onClose]);
  if (!mounted) return null;
  const g = GATES[kind ?? last];
  return (
    <div className={cx(u.root, u.gateScrim, leaving && u.gateLeaving)} onClick={onClose}>
      <div className={u.gate} role="dialog" aria-modal="true" aria-labelledby="vt-gate-title" onClick={(e) => e.stopPropagation()}>
        <button className={u.gateX} onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <img className={u.gateArt} src={`/ui/gate-${g.img}.webp`} alt="" />
        <h2 id="vt-gate-title">{g.title}</h2>
        <p>{g.text}</p>
        <button className={cx(u.btn, u.gateGo)} autoFocus onClick={() => onAuth("signup")}><Icon name="sparkle" />Sign up free</button>
        <button className={cx(u.btn, u.btnSoft, u.gateGo)} onClick={onClose}>I&apos;ll keep exploring</button>
        <div className={u.gateFoot}>Already a member? <button onClick={() => onAuth("signin")}>Sign in</button></div>
      </div>
    </div>
  );
}

/**
 * v16.2: the hand-off from the city to sign in / sign up. A frosted veil rises over the city (blur, then the sign-in
 * screen's own paper colour) while the page loads behind it; the sign-in screen then plays its own entrance.
 */
export function goAuth(router: { push: (u: string) => void; prefetch?: (u: string) => void }, mode: "signin" | "signup" = "signup") {
  const url = mode === "signup" ? "/login?mode=signup" : "/login";
  if (document.getElementById("vt-veil")) return;
  router.prefetch?.(url);
  const v = document.createElement("div");
  v.id = "vt-veil";
  Object.assign(v.style, {
    position: "fixed", inset: "0", zIndex: "999", pointerEvents: "all", background: "rgba(245,245,247,0)",
    backdropFilter: "blur(0px)", WebkitBackdropFilter: "blur(0px)",
    transition: "background .55s cubic-bezier(.22,1,.36,1), backdrop-filter .55s cubic-bezier(.22,1,.36,1), -webkit-backdrop-filter .55s cubic-bezier(.22,1,.36,1)",
  } as Partial<CSSStyleDeclaration>);
  document.body.appendChild(v);
  sessionStorage.setItem("vt-from-city", "1");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    Object.assign(v.style, { background: "rgba(245,245,247,1)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" } as Partial<CSSStyleDeclaration>);
  }));
  setTimeout(() => router.push(url), 420);
  // the veil goes once the new page has painted (or after a moment, whatever happens)
  setTimeout(() => v.remove(), 2500);
}
export const useShell = () => useContext(ShellCtx)!;

export default function Shell({ initialSlug }: { initialSlug?: string }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [projects, setProjects] = useState<Card[]>([]);
  const [rules, setRules] = useState<Rules | null>(null);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [marks, setMarks] = useState<Record<string, number>>({});
  const [screen, setScreen] = useState<Screen>(initialSlug ? { kind: "browse", slug: initialSlug } : null);
  const [chat, setChat] = useState<{ open: boolean; channel: string | null; tab: "global" | "joined" }>({ open: false, channel: null, tab: "global" });
  const [meeting, setMeeting] = useState<string | null>(null);
  const [toastMsg, setToast] = useState<{ t: string; k: number } | null>(null);

  const refresh = useCallback(async () => {
    const [m, p] = await Promise.all([api<{ me: Me | null; rules: Rules }>("/api/me"), api<{ projects: Card[] }>("/api/projects")]);
    if (m.ok) {
      setMe(m.data.me);
      setRules(m.data.rules);
      window.dispatchEvent(new CustomEvent("vt-me", { detail: { signedIn: !!m.data.me } }));
    }
    if (p.ok) setProjects(p.data.projects);
    setReady(true);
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
    const onOpen = (e: Event) => setScreen((e as CustomEvent<Screen>).detail);
    // v18.3: /city?open=studio&slug=… opens your project screen (the wizard's "Open my project")
    const q = new URLSearchParams(window.location.search);
    if (q.get("open") === "studio") {
      setScreen({ kind: "studio", slug: q.get("slug") ?? undefined });
      window.history.replaceState(null, "", "/city");
    }
    window.addEventListener("vt-read", onRead);
    window.addEventListener("vt-open", onOpen);
    const t = setInterval(() => document.visibilityState === "visible" && beat(), 10_000);
    return () => {
      clearInterval(t);
      window.removeEventListener("vt-read", onRead);
      window.removeEventListener("vt-open", onOpen);
    };
  }, [refresh, beat]);

  // the address bar follows the open project (shareable /p/<slug> links), like before
  useEffect(() => {
    const slug = screen?.kind === "browse" ? screen.slug : undefined;
    const want = slug ? `/p/${slug}` : "/city";
    if (window.location.pathname !== want && (slug || window.location.pathname.startsWith("/p/"))) window.history.replaceState(null, "", want);
    const card = slug && projects.find((p) => p.slug === slug);
    document.title = card ? `${card.name} — Vibe Tribe` : "Vibe Tribe — a living city of builders";
    window.dispatchEvent(new CustomEvent("vt-screen", { detail: { open: !!screen, slug: slug ?? null } }));
  }, [screen, projects]);

  const toast = useCallback((t: string) => setToast({ t, k: Date.now() }), []);
  const [gate, setGate] = useState<GateKind | null>(null);
  const needAccount = useCallback((kind: GateKind = "join") => {
    if (me) return false;
    setGate(kind);
    return true;
  }, [me]);
  useEffect(() => {
    const onGate = (e: Event) => setGate(((e as CustomEvent<GateKind>).detail) || "join");
    window.addEventListener("vt-gate", onGate);
    return () => window.removeEventListener("vt-gate", onGate);
  }, []);

  const ctx: Ctx = useMemo(
    () => ({
      me, ready, projects, rules, pulse, marks, refresh, toast, needAccount, setProjects,
      open: (s) => setScreen(s),
      openChat: (channel) => setChat({ open: true, channel: channel ?? null, tab: channel && channel !== "global" ? "joined" : "global" }),
      joinMeeting: (id) => {
        if (needAccount("meet")) return;
        setScreen(null);
        setMeeting(id);
      },
    }),
    [me, ready, projects, rules, pulse, marks, refresh, toast, needAccount],
  );

  const owned = me?.owned ?? [];
  const wip = me?.progress;
  const primary = !me
    ? { label: "Join Vibe Tribe", icon: "sparkle", go: () => goAuth(router, "signup") }
    : wip && (wip.status === "pending" || wip.sentBack) && owned.length === 0
      ? { label: wip.sentBack ? "Changes needed" : "Check status", icon: "clock", go: () => router.push(`/dashboard?project=${wip.slug}`) }
    : owned.length === 0
      ? { label: "Add Project", icon: "plus", go: () => router.push(me.listed ? "/dashboard" : "/join") }
      : { label: owned.length === 1 ? "Your Project" : "Your Projects", icon: "building", go: () => setScreen({ kind: "studio", slug: owned.length === 1 ? owned[0].slug : undefined }) };
  const unreadChats = useMemo(() => {
    if (!pulse) return 0;
    return Object.entries(pulse.latest ?? {}).filter(([ch, seq]) => !ch.startsWith("dm:") && seq > (marks[ch] ?? 0)).length;
  }, [pulse, marks]);
  const unreadDms = useMemo(() => (pulse ? Object.entries(pulse.latest ?? {}).filter(([ch, seq]) => ch.startsWith("dm:") && seq > (marks[ch] ?? 0)).length : 0) + (pulse?.requests ?? 0), [pulse, marks]);
  const count = projects.length;

  return (
    <ShellCtx.Provider value={ctx}>
      <div className={cx(u.root, u.hud)}>
        <Glass as="button" className={cx(u.countPill, u.enter)} style={{ ["--d" as string]: "0.2s" }} onClick={() => setScreen({ kind: "browse" })} aria-label="Browse projects" data-tour="browse">
          <span className={u.liveDot} />
          <span><b>{count || "—"}</b> listed projects</span>
          <span className={u.pillGo}>Browse</span>
        </Glass>

        {/* v16.8: the city is in beta (a label, not a button) */}
        <div className={cx(u.topLeft, u.enter)} style={{ ["--d" as string]: "0.25s" }}>
          <div className={cx(u.dark, u.betaPill)}><span className={u.betaDot} />In Beta</div>
        </div>

        <div className={cx(u.topRight, u.enter)} style={{ ["--d" as string]: "0.3s" }}>
          {me ? (
            <button className={cx(u.dark, u.meBtn)} onClick={() => setScreen({ kind: "hub", tab: "profile" })} aria-label="Your profile" title={me.name}>
              <img src={me.avatar} alt="" />
            </button>
          ) : (
            <button className={cx(u.dark, u.logoBtn)} onClick={() => setScreen({ kind: "center" })} aria-label="Vibe Tribe">
              <img src="/ui/app-1.webp" alt="" />
              Vibe Tribe
            </button>
          )}
        </div>

        <button className={cx(u.dark, u.chatTab, u.enter, chat.open && u.chatTabHidden)} style={{ ["--d" as string]: "0.4s" }} onClick={() => setChat((c) => ({ ...c, open: true }))} aria-label="Open chat" data-tour="chat">
          <Icon name="chat" />
          {unreadChats > 0 && <span className={u.badge}>{unreadChats}</span>}
        </button>

        <div className={cx(u.dock, u.enter)} style={{ ["--d" as string]: "0.5s" }}>
          <button className={cx(u.dark, u.fab)} onClick={() => setScreen({ kind: "hub" })} aria-label="Community Hub" title="Community Hub" data-tour="hub">
            <Icon name="people" />
            {(pulse?.requests ?? 0) > 0 && <span className={u.badge}>{pulse!.requests}</span>}
          </button>
          <button className={cx(u.dark, u.fab)} onClick={() => (needAccount("friends") ? null : setScreen({ kind: "hub", tab: "friends" }))} aria-label="Messages" title="Messages" data-tour="messages">
            <Icon name="plane" />
            {unreadDms - (pulse?.requests ?? 0) > 0 && <span className={u.badge}>{unreadDms - (pulse?.requests ?? 0)}</span>}
          </button>
          <button className={u.primary} onClick={primary.go} data-tour="primary">
            <Icon name={primary.icon} />
            {primary.label}
          </button>
        </div>
      </div>

      <ChatPanel open={chat.open} channel={chat.channel} tab={chat.tab}
        onTab={(tab) => setChat((c) => ({ ...c, tab, channel: null }))}
        onChannel={(channel) => setChat((c) => ({ ...c, channel }))}
        onClose={() => setChat((c) => ({ ...c, open: false }))} />

      <Browse open={screen?.kind === "browse"} slug={screen?.kind === "browse" ? screen.slug : undefined} onClose={() => setScreen(null)} />
      <Studio open={screen?.kind === "studio"} slug={screen?.kind === "studio" ? screen.slug : undefined} tab={screen?.kind === "studio" ? screen.tab : undefined} onClose={() => setScreen(null)} />
      <Hub open={screen?.kind === "hub"} tab={screen?.kind === "hub" ? screen.tab : undefined} id={screen?.kind === "hub" ? screen.id : undefined} dm={screen?.kind === "hub" ? screen.dm : undefined} onClose={() => setScreen(null)} />
      <Center open={screen?.kind === "center"} onClose={() => setScreen(null)} onChat={(tab) => { setScreen(null); setChat({ open: true, channel: null, tab }); }} primary={primary} />
      <Tour ready={ready} userId={me?.id ?? null} busy={!!screen || chat.open || !!meeting || !!gate} />
      {meeting && <MeetingRoom id={meeting} onClose={() => setMeeting(null)} />}
      <Gate kind={gate} onClose={() => setGate(null)} onAuth={(mode) => goAuth(router, mode)} />
      {toastMsg && <div key={toastMsg.k} className={cx(u.root, u.toast)} onAnimationEnd={() => setToast(null)}>{toastMsg.t}</div>}
    </ShellCtx.Provider>
  );
}

/** The left chat panel: Global, and Joined (your project communities: one opens straight away, several are listed). */
function ChatPanel({ open, channel, tab, onTab, onChannel, onClose }: {
  open: boolean; channel: string | null; tab: "global" | "joined"; onTab: (t: "global" | "joined") => void; onChannel: (c: string | null) => void; onClose: () => void;
}) {
  const { me, projects, pulse, marks, open: openScreen, needAccount } = useShell();
  const [mounted, leaving] = usePresence(open, 440);
  const joined = projects.filter((p) => p.joined || p.mine);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!mounted) return null;

  const single = tab === "joined" && joined.length === 1;
  const room = tab === "joined" ? (channel ?? (single ? `clan:${joined[0].slug}` : null)) : "global";
  const card = room?.startsWith("clan:") ? projects.find((p) => p.slug === room.slice(5)) : null;
  const unread = (ch: string) => (pulse?.latest?.[ch] ?? 0) > (marks[ch] ?? 0);

  return (
    <aside className={cx(u.root, u.panel, leaving ? u.panelOut : u.panelIn)} aria-label="Chat">
      <div className={u.panelHead}>
        {card && !single ? (
          <button className={u.back} onClick={() => onChannel(null)} aria-label="Back to your communities"><Icon name="back" /></button>
        ) : null}
        <div className={u.panelTitle}>
          {card ? <><img src={card.logo ?? "/ui/app-3.webp"} alt="" /><span>{card.name}</span></> : <span>Chat</span>}
        </div>
        {card && <button className={u.iconBtn} onClick={() => openScreen({ kind: "browse", slug: card.slug })} aria-label="Project details" title="Project details"><Icon name="eye" /></button>}
        <button className={u.iconBtn} onClick={onClose} aria-label="Close chat"><Icon name="close" /></button>
      </div>
      <Seg value={tab} options={[["global", "Global"], ["joined", `Joined${joined.length ? ` · ${joined.length}` : ""}`]]} onChange={onTab} />
      {room ? (
        <div key={room} className={tab === "global" ? u.slideBack : u.slide} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}><ChatThread channel={room} placeholder={room === "global" ? "Message everyone" : `Message ${card?.name ?? ""}`} onPerson={(id) => openScreen({ kind: "hub", tab: "builders", id })} /></div>
      ) : !me ? (
        <div key="in" className={cx(u.center, u.slide)}>
          <img src="/ui/app-6.webp" alt="" style={{ width: "3.6rem", height: "3.6rem", marginBottom: "0.9rem", filter: "drop-shadow(0 8px 14px rgba(0,0,0,.15))" }} />
          <b style={{ fontSize: "1.02rem" }}>Your project chats live here</b>
          <p className={u.muted} style={{ textAlign: "center", fontSize: "0.9rem", margin: "0.35rem 0 1rem", maxWidth: "17rem", lineHeight: 1.45 }}>Sign in to join project communities and chat with their teams.</p>
          <button className={u.btn} onClick={() => needAccount("chat")}>Sign in</button>
        </div>
      ) : joined.length === 0 ? (
        <div key="none" className={cx(u.center, u.slide)}>
          <img src="/ui/app-2.webp" alt="" style={{ width: "3.6rem", height: "3.6rem", marginBottom: "0.9rem", filter: "drop-shadow(0 8px 14px rgba(0,0,0,.15))" }} />
          <b style={{ fontSize: "1.02rem" }}>No communities yet</b>
          <p className={u.muted} style={{ textAlign: "center", fontSize: "0.9rem", margin: "0.35rem 0 1rem", maxWidth: "17rem", lineHeight: 1.45 }}>Join a project and its chat shows up here.</p>
          <button className={u.btn} onClick={() => openScreen({ kind: "browse" })}>Browse projects</button>
        </div>
      ) : (
        <div key="list" className={cx(u.list, u.slide)}>
          {joined.map((p, i) => (
            <button key={p.slug} className={u.row} style={{ ["--i" as string]: i }} onClick={() => onChannel(`clan:${p.slug}`)}>
              <img src={p.logo ?? "/ui/app-3.webp"} alt="" />
              <div className={u.rowMain}><b>{p.name}</b><small>{p.members} members · {p.category}</small></div>
              {unread(`clan:${p.slug}`) && <span className={u.unread} />}
              <Icon name="chevron" className={u.muted} />
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
