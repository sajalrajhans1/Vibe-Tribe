"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Profile, RoomArt } from "@/lib/types";
import Sign from "@/components/world/Sign";
import Shell from "./Shell";
import Time from "./Time";
import s from "./member.module.css";

// where an image of art.w x art.h lands inside a size x size box with object-fit: contain
const fit = (a: RoomArt, size: number) => {
  const k = Math.min(size / a.w, size / a.h);
  return { left: (size - a.w * k) / 2, top: (size - a.h * k) / 2, width: a.w * k, height: a.h * k };
};

export type QueueItem = {
  id: string;
  slug: string;
  status: string;
  reviewNote: string | null;
  reviewFix?: string[];
  routes: Record<string, string | undefined>;
  owner: string;
  profile: Profile;
  art: string;
  // v14: a starter building's measured rooftop sign, so the admin sees the logo or initials visitors will see
  signArt: RoomArt | null;
  submittedAt: string | null;
  placed: [number, number] | null;
  proposed: [number, number] | null;
  live: boolean;
};

const FIXES: [string, string][] = [["logo", "Logo"], ["banner", "Banner"], ["building", "Building"], ["details", "Details"]];
const LABEL: Record<string, string> = { pending: "Waiting for review", rejected: "Sent back", draft: "Draft", approved: "Approved" };

function Item({ it, open }: { it: QueueItem; open: [number, number][] }) {
  const router = useRouter();
  const [cell, setCell] = useState(it.proposed ? it.proposed.join(",") : "");
  const [note, setNote] = useState("");
  const [fix, setFix] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/admin/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ roomId: it.id, ...body }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "Something went wrong.");
    setNote("");
    setFix([]);
    router.refresh();
  }

  const p = it.profile;
  return (
    <article className={s.card}>
      <div className={s.artBox}>
        <img className={s.art} src={it.art} alt={`${p.name} building`} />
        {it.signArt && <Sign art={it.signArt} box={fit(it.signArt, 220)} name={p.name} logo={p.logo} accent={p.accent ?? "#3ee08a"} />}
      </div>
      <div>
        <div className={s.row} style={{ justifyContent: "space-between" }}>
          <h2 className={s.h2} style={{ margin: 0 }}>{p.name}</h2>
          <span className={`${s.pill} ${s[it.status] ?? ""}`}>{LABEL[it.status] ?? it.status}</span>
        </div>
        <p className={s.note} style={{ margin: "4px 0 8px" }}>{it.owner}<Time iso={it.submittedAt} prefix=" · submitted " /></p>
        {p.tagline && <p style={{ margin: "0 0 6px", fontWeight: 600 }}>{p.tagline}</p>}
        {p.story && <p className={s.note} style={{ margin: "0 0 8px" }}>{p.story.slice(0, 280)}{p.story.length > 280 ? "…" : ""}</p>}
        <p className={s.note} style={{ margin: "0 0 10px" }}>
          Routes: {["mcp", "api", "pdf", "upload"].map((k) => (it.routes[k] ? `✓ ${k.toUpperCase()}` : `· ${k.toUpperCase()}`)).join("  ")}
          {it.live && " · has a live version"}
        </p>
        <div className={s.row} style={{ marginBottom: 10 }}>
          <Link className={s.ghost} href={`/preview/${it.id}`} target="_blank">Open preview</Link>
          {it.placed ? (
            <span className={s.note}>Placed on cell {it.placed.join(", ")}</span>
          ) : (
            <select className={s.input} style={{ width: "auto" }} value={cell} onChange={(e) => setCell(e.target.value)} aria-label="Cell">
              {open.map((c) => <option key={c.join(",")} value={c.join(",")}>Cell {c.join(", ")}{it.proposed && c.join(",") === it.proposed.join(",") ? " (proposed)" : ""}</option>)}
            </select>
          )}
          <button className={s.green} disabled={busy || it.status === "approved"} onClick={() => act({ action: "approve", ...(cell && !it.placed ? { cell: cell.split(",").map(Number) } : {}) })}>
            Approve
          </button>
        </div>
        {/* v18.3: tick exactly what to change; the member's wizard then shows only those parts */}
        <div className={s.row} style={{ marginBottom: 8, gap: 6 }}>
          <span className={s.note} style={{ margin: 0 }}>Ask them to change:</span>
          {FIXES.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setFix((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]))}
              style={{ padding: "5px 11px", borderRadius: 999, border: 0, cursor: "pointer", font: "inherit", fontSize: 12.5, fontWeight: 700,
                background: fix.includes(k) ? "#fee2e2" : "rgba(20,33,42,0.05)", color: fix.includes(k) ? "#b42318" : "#3a3a3c",
                boxShadow: fix.includes(k) ? "0 0 0 1.5px #f87171" : "none" }}>
              {fix.includes(k) ? "✓ " : ""}{label}
            </button>
          ))}
        </div>
        <div className={s.row}>
          <input className={s.input} style={{ flex: "1 1 220px", width: "auto" }} placeholder="What should they change? (optional if you ticked parts)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
          <button className={s.btn} disabled={busy || (!note.trim() && !fix.length)} onClick={() => act({ action: "sendBack", note, fix })}>Send back</button>
        </div>
        {it.status === "rejected" && it.reviewNote && <p className={s.note}>Last note: {it.reviewNote}{it.reviewFix?.length ? ` (change: ${it.reviewFix.join(", ")})` : ""}</p>}
        {err && <p className={s.error}>{err}</p>}
      </div>
    </article>
  );
}

/** v15: the queue on its own, for the back office's Review tab. */
export function QueueList({ items, open }: { items: QueueItem[]; open: [number, number][] }) {
  return <div className={s.queue}>{items.length ? items.map((it) => <Item key={it.id} it={it} open={open} />) : <p className={s.note}>No member rooms yet.</p>}</div>;
}

export default function AdminQueue({ items, open }: { items: QueueItem[]; open: [number, number][] }) {
  const pending = items.filter((i) => i.status === "pending").length;
  return (
    <Shell right={<><Link className={s.brand} href="/dashboard">My room</Link><Link className={s.brand} href="/city">The city</Link></>}>
      <h1 className={s.h1}>Review queue</h1>
      <p className={s.lead}>{pending ? `${pending} waiting for review.` : "Nothing waiting for review."} Approving puts the draft live on the chosen cell; visitors keep seeing the last approved version until then.</p>
      <div className={s.queue}>
        {items.length ? items.map((it) => <Item key={it.id} it={it} open={open} />) : <p className={s.note}>No member rooms yet.</p>}
      </div>
    </Shell>
  );
}
