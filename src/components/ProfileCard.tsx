"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicRoom, RoomArt } from "@/lib/types";
import Sign from "./world/Sign";
import { VOTES_PER_LEVEL, towerLevels } from "@/lib/iso";
import styles from "./ProfileCard.module.css";

type Tab = "story" | "work" | "updates" | "contact";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const TABS: [Tab, string][] = [["story", "Story"], ["work", "Featured work"], ["updates", "Updates"], ["contact", "Contact"]];

const initialsOf = (name: string) => name.split(/[\s.-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** How to reach them: an email, or a contact page link, else their main link. */
function contactHref(contact: string | undefined, fallback: string) {
  const c = (contact ?? "").trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return `mailto:${c}`;
  if (/^https?:\/\//.test(c)) return c;
  return fallback || null;
}

/** The brand's mark beside its name; members without one get their initials in their colour. */
function Logo({ src, name }: { src?: string; name: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={styles.logo} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && !broken ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : <b>{initialsOf(name)}</b>}
    </span>
  );
}

/** The building, with a starter building's rooftop sign (logo or initials) drawn on like it is on the map. */
function HeroArt({ art, name, logo, accent }: { art: RoomArt; name: string; logo?: string; accent: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || !art.sign) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [art.sign]);
  const h = (w * art.h) / art.w;
  return (
    <div ref={ref} className={styles.heroArt} style={{ aspectRatio: `${art.w} / ${art.h}`, ["--ar" as string]: art.w / art.h }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art.url} alt="" />
      {art.sign && w > 0 && <Sign art={art} box={{ left: 0, top: 0, width: w, height: h }} name={name} logo={logo} accent={accent} />}
    </div>
  );
}

export default function ProfileCard({ room, votes, onClose, onVoted, onToast }: {
  room: PublicRoom; votes: number; onClose: () => void; onVoted: (n: number) => void; onToast: (s: string) => void;
}) {
  const p = room.profile;
  const [tab, setTab] = useState<Tab>("story");
  const [myVote, setMyVote] = useState(0);
  const [busy, setBusy] = useState(false);
  const accent = p.accent ?? "#72c6bd";

  useEffect(() => {
    setTab("story");
    fetch(`/api/rooms/${room.slug}/vote`).then((r) => (r.ok ? r.json() : null)).then((d) => d && setMyVote(d.mine ?? 0)).catch(() => {});
  }, [room.slug]);

  const vote = async (value: 1 | -1) => {
    if (busy) return;
    setBusy(true);
    const next = myVote === value ? 0 : value;
    try {
      const r = await fetch(`/api/rooms/${room.slug}/vote`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ value: next }) });
      if (r.status === 401) {
        onToast("Join Vibe Tribe to vote — one vote per member");
        return;
      }
      if (!r.ok) {
        onToast((await r.json().catch(() => null))?.error ?? "That vote didn't go through. Try again.");
        return;
      }
      const d = await r.json();
      const before = towerLevels(votes);
      setMyVote(next);
      onVoted(d.votes);
      const after = towerLevels(d.votes);
      // brief p16: "10 net votes · 2 tiles high / Tommy's studio just grew" (here buildings grow in size, not tiles)
      const size = after ? `size ${after} of 6` : "starting size";
      if (after > before) onToast(`${d.votes} net votes · ${size} — ${p.name} just grew`);
      else if (after < before) onToast(`${d.votes} net votes · ${size} — ${p.name} got smaller`);
      else onToast(next === 0 ? "Vote removed" : `${next > 0 ? "Upvoted" : "Downvoted"} · ${d.votes} net votes`);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const url = `${window.location.origin}/p/${room.slug}`;
    // phones: the system share sheet (WhatsApp, Messages, …); elsewhere, or if it is dismissed, copy the link
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: `${p.name} on Vibe Tribe`, text: p.tagline, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      onToast("Profile link copied");
    } catch {
      onToast(url);
    }
  };

  const levels = towerLevels(votes);
  const toNext = VOTES_PER_LEVEL - (Math.max(0, votes) % VOTES_PER_LEVEL);

  return (
    <div className={styles.scrim} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className={styles.card} style={{ ["--accent" as string]: accent }} role="dialog" aria-label={`${p.name} profile`}>
        <div className={styles.chrome}>
          <span className={styles.dots}><i /><i /><i /></span>
          <span className={styles.crumb}>World map <b>/</b> {p.name}</span>
          <button className={styles.link} onClick={copy}><span className={styles.wide}>Copy profile link</span><span className={styles.narrow}>Share</span></button>
          <button className={styles.close} onClick={onClose} aria-label="Close profile">✕</button>
        </div>

        <div className={styles.hero}>
          <div className={styles.heroText}>
            <div className={styles.brandRow}>
              <Logo src={p.logo} name={p.name} />
              <span className={styles.kicker}>{p.category}</span>
            </div>
            <h1>{p.name}</h1>
            <p className={styles.tagline}>{p.tagline}</p>
            {(p.owner || p.location) && <p className={styles.byline}>{[p.owner, p.location].filter(Boolean).join(" · ")}</p>}
            {(p.stat || p.price) && (
              <div className={styles.meta}>
                {p.stat && <span className={styles.stat}>{p.stat}</span>}
                {p.price && <span>{p.price}</span>}
              </div>
            )}
          </div>
          <HeroArt art={room.art} name={p.name} logo={p.logo} accent={accent} />
        </div>

        <div className={styles.actions}>
          {p.ctaUrl && <a className={styles.primary} href={p.ctaUrl} target="_blank" rel="noopener noreferrer">{p.ctaLabel || "Visit"} ↗</a>}
          <div className={styles.voteBox}>
            <button className={`${styles.vote} ${myVote === 1 ? styles.on : ""}`} onClick={() => vote(1)} aria-pressed={myVote === 1}>↑ Upvote</button>
            <span className={styles.count}>{votes} net</span>
            <button className={`${styles.vote} ${myVote === -1 ? styles.onDown : ""}`} onClick={() => vote(-1)} aria-pressed={myVote === -1}>↓ Downvote</button>
          </div>
          <span className={styles.tower}>{levels ? `Grown ${levels} of 6 times` : "Starting size"} · {levels >= 6 ? "as big as it gets" : `${toNext} vote${toNext === 1 ? "" : "s"} to grow`}</span>
        </div>

        <nav className={styles.tabs}>
          {TABS.map(([t, label]) => (
            <button key={t} className={tab === t ? styles.active : ""} onClick={() => setTab(t)}>
              {label}
            </button>
          ))}
        </nav>

        <div className={styles.body}>
          {tab === "story" && (
            <div className={styles.grid}>
              <div>
                <h3>Why {p.name} exists</h3>
                <p>{p.story}</p>
                {p.problem && <p className={styles.muted}><b>Problem:</b> {p.problem}</p>}
                {p.audience && <p className={styles.muted}><b>For:</b> {p.audience}</p>}
              </div>
              <dl className={styles.facts}>
                {p.stat && (<><dt>Traction</dt><dd>{p.stat}</dd></>)}
                {p.price && (<><dt>Price</dt><dd>{p.price}</dd></>)}
                {p.location && (<><dt>Based in</dt><dd>{p.location}</dd></>)}
                <dt>Room</dt><dd>{room.approvedAt ? `Moved in ${DAY.format(new Date(room.approvedAt))}` : "Founding campus"} · {votes} net votes</dd>
              </dl>
            </div>
          )}
          {tab === "work" && (
            <div className={styles.work}>
              {p.billboard && p.ctaUrl && (
                <a className={styles.site} href={p.ctaUrl} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.billboard} alt={`${p.name} website`} loading="lazy" />
                  <span><b>{p.ctaUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</b><small>Visit the website ↗</small></span>
                </a>
              )}
              {(p.featured?.length ? p.featured : [{ title: p.name, description: p.tagline, url: p.ctaUrl }]).map((f) => (
                <a key={f.title} className={styles.workItem} href={f.url || p.ctaUrl || undefined} target="_blank" rel="noopener noreferrer">
                  <span className={styles.play}>▶</span>
                  <span><b>{f.title}</b><small>{f.description}</small></span>
                </a>
              ))}
            </div>
          )}
          {tab === "updates" && (
            <ol className={styles.updates}>
              {(p.updates ?? []).map((u, i) => (
                <li key={i}>
                  <time dateTime={u.date}>{DAY.format(new Date(`${u.date}T12:00:00Z`))}</time>
                  <p>{u.text}</p>
                </li>
              ))}
              {room.approvedAt && (
                <li className={styles.joined}>
                  <time dateTime={room.approvedAt}>{DAY.format(new Date(room.approvedAt))}</time>
                  <p>{p.name} moved into Vibe Tribe.</p>
                </li>
              )}
            </ol>
          )}
          {tab === "contact" && (
            <div className={styles.contact}>
              <p>{p.contact && !/^https?:\/\//.test(p.contact) ? p.contact : `Reach ${p.name} through ${p.contact ? "their contact page" : "their site"}.`}</p>
              {contactHref(p.contact, p.ctaUrl) && (
                <a className={styles.secondary} href={contactHref(p.contact, p.ctaUrl)!} target="_blank" rel="noopener noreferrer">
                  Contact {p.owner ?? p.name}
                </a>
              )}
              <p className={styles.muted}>Portfolio link: <code>/p/{room.slug}</code></p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
