"use client";
// v16: one chat conversation (global, a project's community, or a friend), polled every 2.5 s while open.
// Used by the left chat panel, the project page's Main Chat and the Hub's messages.
import { useCallback, useEffect, useRef, useState } from "react";
import { api, markRead, timeAgo, type Msg } from "@/components/community/client";
import { Icon, cx, u } from "./kit";
import { useShell } from "./Shell";

export default function ChatThread({ channel, theme, placeholder, onPerson }: { channel: string; theme?: string; placeholder?: string; onPerson?: (id: string) => void }) {
  const { me, needAccount } = useShell();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [canPost, setCanPost] = useState(false);
  const [locked, setLocked] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const last = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);

  const load = useCallback(
    async (fresh: boolean) => {
      const r = await api<{ messages: Msg[]; canPost: boolean }>(`/api/community/chat?channel=${encodeURIComponent(channel)}&after=${fresh ? 0 : last.current}`);
      setLoaded(true);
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
    last.current = 0;
    stick.current = true;
    setLoaded(false);
    setMsgs([]);
    load(true);
    const t = setInterval(() => document.visibilityState === "visible" && load(false), 2500);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: msgs.length > 1 ? "smooth" : "auto" });
  }, [msgs]);

  // the box grows with what you type (up to a few lines), so typing never jumps
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 112)}px`;
  }, [text]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    if (needAccount("chat")) return;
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

  return (
    <div className={cx(theme && u.themed, theme && u[`th-${theme}`])} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <div className={u.msgs} ref={logRef} onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
      }}>
        {!loaded && <div className={u.loading}><span className={u.spin} /></div>}
        {loaded && locked && <div className={u.hint}>{locked}</div>}
        {loaded && !locked && !msgs.length && <div className={u.hint}>No messages yet. Say hello 👋</div>}
        {msgs.map((m, i) => {
          const prev = msgs[i - 1];
          const cont = prev && prev.user.id === m.user.id && Date.parse(m.at) - Date.parse(prev.at) < 5 * 60_000;
          return cont ? (
            <div key={m.id} className={cx(u.msg, u.msgCont, m.user.id === me?.id && u.mine)}>
              <div className={u.msgText}>{m.body}</div>
            </div>
          ) : (
            <div key={m.id} className={cx(u.msg, m.user.id === me?.id && u.mine)}>
              <img src={m.user.avatar} alt="" onClick={() => onPerson?.(m.user.id)} style={{ cursor: onPerson ? "pointer" : undefined }} />
              <div className={u.msgBody}>
                <div className={u.msgMeta}><b>{m.user.name}</b><time dateTime={m.at}>{timeAgo(m.at)}</time></div>
                <div className={u.msgText}>{m.body}</div>
              </div>
            </div>
          );
        })}
      </div>
      {err && <div className={u.error} style={{ padding: "0 1rem" }}>{err}</div>}
      {!locked && (
        <form className={u.composer} onSubmit={send}>
          <textarea ref={taRef} rows={1} value={text} maxLength={500} placeholder={me ? (canPost || !loaded ? placeholder ?? "Message" : "Join to chat here") : "Sign in to chat"}
            disabled={!!me && loaded && !canPost} onFocus={(e) => { if (!me) { e.currentTarget.blur(); needAccount("chat"); } }}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }} />
          <button className={u.send} disabled={!text.trim() || sending} aria-label="Send"><Icon name="send" /></button>
        </form>
      )}
    </div>
  );
}
