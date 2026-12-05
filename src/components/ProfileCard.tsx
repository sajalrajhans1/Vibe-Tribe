"use client";

import { useEffect, useState } from "react";
import type { PublicRoom } from "@/lib/types";
import { VOTES_PER_LEVEL, towerLevels } from "@/lib/iso";
import styles from "./ProfileCard.module.css";

type Tab = "story" | "work" | "contact";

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
      const d = await r.json();
      const before = towerLevels(votes);
      setMyVote(next);
      onVoted(d.votes);
      const after = towerLevels(d.votes);
      if (after > before) onToast(`${p.name} just grew! Now size ${after} of 6`);
      else if (after < before) onToast(after ? `${p.name} shrank to size ${after} of 6` : `${p.name} is back to its starting size`);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const url = `${window.location.origin}/p/${room.slug}`;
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
          <button className={styles.link} onClick={copy}>Copy profile link</button>
          <button className={styles.close} onClick={onClose} aria-label="Close profile">✕</button>
        </div>

        <div className={styles.hero}>
          <div className={styles.heroText}>
            <span className={styles.kicker}>{p.category}</span>
            <h1>{p.name}</h1>
            <p className={styles.tagline}>{p.tagline}</p>
            <div className={styles.meta}>
              {p.owner && <span>{p.owner}</span>}
              {p.location && <span>{p.location}</span>}
            </div>
          </div>
          <img className={styles.heroArt} src={room.art.url} alt="" />
        </div>

        <div className={styles.actions}>
          <a className={styles.primary} href={p.ctaUrl} target="_blank" rel="noopener noreferrer">{p.ctaLabel} ↗</a>
          <div className={styles.voteBox}>
            <button className={`${styles.vote} ${myVote === 1 ? styles.on : ""}`} onClick={() => vote(1)} aria-pressed={myVote === 1}>↑ Upvote</button>
            <span className={styles.count}>{votes} net</span>
            <button className={`${styles.vote} ${myVote === -1 ? styles.onDown : ""}`} onClick={() => vote(-1)} aria-pressed={myVote === -1}>↓ Downvote</button>
          </div>
          <span className={styles.tower}>{levels ? `Grown ${levels} of 6 times` : "Starting size"} · {levels >= 6 ? "as big as it gets" : `${toNext} vote${toNext === 1 ? "" : "s"} to grow`}</span>
        </div>

        <nav className={styles.tabs}>
          {(["story", "work", "contact"] as Tab[]).map((t) => (
            <button key={t} className={tab === t ? styles.active : ""} onClick={() => setTab(t)}>
              {t === "story" ? "Story" : t === "work" ? "Featured work" : "Contact"}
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
                <dt>Room</dt><dd>Cell {room.gx}, {room.gy} · {votes} net votes</dd>
              </dl>
            </div>
          )}
          {tab === "work" && (
            <div className={styles.work}>
              {(p.featured?.length ? p.featured : [{ title: p.name, description: p.tagline, url: p.ctaUrl }]).map((f) => (
                <a key={f.title} className={styles.workItem} href={f.url ?? p.ctaUrl} target="_blank" rel="noopener noreferrer">
                  <span className={styles.play}>▶</span>
                  <span><b>{f.title}</b><small>{f.description}</small></span>
                </a>
              ))}
            </div>
          )}
          {tab === "contact" && (
            <div className={styles.contact}>
              <p>{p.contact ? p.contact : `Reach ${p.name} through their site.`}</p>
              <a className={styles.secondary} href={p.contact?.includes("@") ? `mailto:${p.contact}` : p.ctaUrl} target="_blank" rel="noopener noreferrer">
                Contact {p.owner ?? p.name}
              </a>
              <p className={styles.muted}>Portfolio link: <code>/p/{room.slug}</code></p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
