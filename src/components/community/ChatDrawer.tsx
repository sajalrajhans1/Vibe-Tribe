"use client";

// v15: the chat drawer. World chat for everyone, a chat per clan you belong to, and one-to-one chats with friends.
// The open channel is polled every 2.5 s for new messages; reading it clears its unread dot.
import { useCallback, useEffect, useRef, useState } from "react";
import { api, avatarSrc, dmChannel, icon, markRead, readMarks, timeAgo, type Msg } from "./client";
import { useCommunity } from "./Community";
import g from "./game.module.css";
import c from "./community.module.css";

type Tab = "world" | "clan" | "friends";
const tabOf = (ch: string): Tab => (ch.startsWith("clan:") ? "clan" : ch.startsWith("dm:") ? "friends" : "world");

export default function ChatDrawer({ channel, onChannel, onClose }: { channel: string; onChannel: (ch: string) => void; onClose: () => void }) {
  const { state, pulse, open, openPerson, needAccount } = useCommunity();
  const me = state.me;
  const [tab, setTab] = useState<Tab>(tabOf(channel));
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [canPost, setCanPost] = useState(false);
  const [locked, setLocked] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const last = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const marks = readMarks();

  const myClans = state.clans.filter((k) => state.mine.includes(k.slug));
  const friends = state.friends.filter((f) => f.status === "accepted");

  // switching tabs picks that tab's first conversation
  function pickTab(t: Tab) {
    setTab(t);
    if (t === "world") onChannel("global");
    else if (t === "clan" && myClans[0]) onChannel(`clan:${myClans[0].slug}`);
    else if (t === "friends" && friends[0] && me) onChannel(dmChannel(me.id, friends[0].id));
  }
  const showing = tabOf(channel) === tab;

  const load = useCallback(
    async (fresh: boolean) => {
      const r = await api<{ messages: Msg[]; canPost: boolean }>(`/api/community/chat?channel=${encodeURIComponent(channel)}&after=${fresh ? 0 : last.current}`);
      if (!r.ok) {
        setLocked(r.data.error ?? "Can't open this chat.");
        setMsgs([]);
        return;
      }
      setLocked(null);
      setCanPost(r.data.canPost);
      const got = r.data.messages;
      if (fresh) setMsgs(got);
      else if (got.length) setMsgs((m) => [...m, ...got.filter((x) => !m.some((y) => y.id === x.id))].slice(-200));
      const top = got.at(-1)?.seq;
      if (top) {
        last.current = Math.max(last.current, top);
        markRead(channel, top);
      }
    },
    [channel],
  );

  useEffect(() => {
    if (!showing) return;
    last.current = 0;
    stick.current = true;
    load(true);
    const t = setInterval(() => document.visibilityState === "visible" && load(false), 2500);
    return () => clearInterval(t);
  }, [channel, showing, load]);

  // keep the newest message in view unless you scrolled up to read
  useEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (needAccount("Make a free account to chat.")) return;
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setErr(null);
    const r = await api<{ message: Msg }>("/api/community/chat", { channel, body });
    setSending(false);
    if (!r.ok) return setErr(r.data.error ?? "Couldn't send.");
    setText("");
    stick.current = true;
    setMsgs((m) => [...m, r.data.message]);
    last.current = Math.max(last.current, r.data.message.seq);
    markRead(channel, r.data.message.seq);
  }

  async function del(id: string) {
    await api(`/api/community/chat?id=${id}`, undefined, "DELETE");
    setMsgs((m) => m.filter((x) => x.id !== id));
  }

  const unread = (ch: string) => (pulse?.latest?.[ch] ?? 0) > (marks[ch] ?? 0) && ch !== channel;

  return (
    <aside className={`${g.panelDark} ${c.drawer}`} aria-label="Chat">
      <div className={c.drawerTop}>
        <h2 className={g.title}>Chat</h2>
        <button className={c.chClose} onClick={onClose} aria-label="Close chat" />
      </div>
      <div className={c.chTabs} role="tablist">
        {(["world", "clan", "friends"] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`${g.btn} ${g.small} ${tab === t ? g.yellow : g.blue}`} onClick={() => pickTab(t)}>
            <img src={icon(t === "world" ? "globe" : t === "clan" ? "clan" : "friends")} alt="" width={20} height={20} />
            {t === "world" ? "World" : t === "clan" ? "Clans" : "Friends"}
          </button>
        ))}
      </div>

      {tab === "clan" && (
        myClans.length ? (
          <div className={c.picker}>
            {myClans.map((k) => (
              <button key={k.slug} className={`${c.chip} ${channel === `clan:${k.slug}` ? c.chipOn : ""}`} onClick={() => onChannel(`clan:${k.slug}`)}>
                {k.logo ? <img src={k.logo} alt="" /> : <img src={icon("clan")} alt="" />}
                {k.name}
                {unread(`clan:${k.slug}`) && <span className={c.unread} />}
              </button>
            ))}
          </div>
        ) : (
          <div className={c.locked}>
            You&apos;re not in a clan yet. Every company in the city is a clan: join one to chat with its people.
            <div style={{ marginTop: 10 }}><button className={`${g.btn} ${g.small}`} onClick={() => open({ kind: "clans" })}>Browse clans</button></div>
          </div>
        )
      )}
      {tab === "friends" && (
        friends.length && me ? (
          <div className={c.picker}>
            {friends.map((f) => {
              const ch = dmChannel(me.id, f.id);
              return (
                <button key={f.id} className={`${c.chip} ${channel === ch ? c.chipOn : ""}`} onClick={() => onChannel(ch)}>
                  <img src={avatarSrc(f.avatar)} alt="" />
                  {f.name}
                  {unread(ch) && <span className={c.unread} />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className={c.locked}>
            {me ? "No friends yet. Tap a name in the chat, or find people by name." : "Make a free account to add friends and message them."}
            <div style={{ marginTop: 10 }}>
              <button className={`${g.btn} ${g.small}`} onClick={() => (me ? open({ kind: "friends", tab: "find" }) : needAccount("Make a free account to add friends."))}>{me ? "Find people" : "Join free"}</button>
            </div>
          </div>
        )
      )}

      {showing && (
        <>
          <div className={c.log} ref={logRef} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }}>
            {locked ? (
              <div className={c.empty}>{locked}</div>
            ) : msgs.length === 0 ? (
              <div className={c.empty}>No messages yet. Say hi! 👋</div>
            ) : (
              msgs.map((m) => (
                <div key={m.id} className={`${c.msg} ${m.user.id === me?.id ? c.mine : ""}`}>
                  <button className={c.avatarBtn} onClick={() => openPerson(m.user)} aria-label={m.user.name}><img src={avatarSrc(m.user.avatar)} alt="" /></button>
                  <div className={c.bubble}>
                    <div className={c.who}>
                      <b onClick={() => openPerson(m.user)}>{m.user.name}</b>
                      {m.user.admin && <span className={c.adminTag}>ADMIN</span>}
                      <time dateTime={m.at}>{timeAgo(m.at)}</time>
                      {me?.admin && !channel.startsWith("dm:") && <button className={c.del} onClick={() => del(m.id)}>delete</button>}
                    </div>
                    <div className={c.text}>{m.body}</div>
                  </div>
                </div>
              ))
            )}
          </div>
          {!locked && (me ? (
            canPost ? (
              <form className={c.compose} onSubmit={send}>
                <input className={g.input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={channel === "global" ? "Message the whole city…" : "Write a message…"} aria-label="Message" />
                <button className={c.send} disabled={!text.trim() || sending} aria-label="Send" />
              </form>
            ) : (
              <div className={c.locked}>Only friends can message each other here.</div>
            )
          ) : (
            <div className={c.compose}><button className={`${g.btn} ${g.wide}`} onClick={() => needAccount("Make a free account to chat.")}>Join free to chat</button></div>
          ))}
          {err && <p className={g.error}>{err}</p>}
        </>
      )}
    </aside>
  );
}
