"use client";
// v16: Browse Projects. A grid of project cards (photo on top, name with the verified tick, about, counts and a
// Join button) that tip away as they scroll, and a details page per project: banner, reputation, up/down votes
// (the building grows with them), the community, meetings, test-mode donations and Reddit-style threaded comments.
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, timeAgo } from "@/components/community/client";
import { Empty, Head, Icon, Seg, Spinner, Verified, Window, cx, fmtDate, plural, u } from "./kit";
import { useShell, type Card } from "./Shell";
import type { Profile } from "@/lib/types";

type P = { id: string; name: string; avatar: string; headline: string; online: boolean; admin: boolean };
type C = { id: string; parentId: string | null; userId: string; body: string; at: string; up: number; down: number; deleted?: boolean; user: P | null };
type Detail = {
  slug: string; profile: Profile; banner: string; about: string; links: { label: string; url: string }[]; theme: string; verified: boolean; approvedAt: string | null;
  votes: number; myVote: number; stats: { rep: number; up: number; down: number; members: number; active: number; comments: number; donated: number };
  owners: P[]; members: P[]; isMember: boolean; isOwner: boolean; bell: boolean; comments: C[]; myCommentVotes: Record<string, number>;
  meetings: { id: string; title: string; agenda: string; startsAt: string; minutes: number; host: P; going: number; rsvp: boolean }[];
  liveMeeting: { id: string; title: string } | null;
};
type Sort = "rep" | "new" | "members" | "joined";

export default function Browse({ open, slug, onClose }: { open: boolean; slug?: string; onClose: () => void }) {
  const { projects, open: go } = useShell();
  const [sort, setSort] = useState<Sort>("rep");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const cats = useMemo(() => ["All", ...[...new Set(projects.map((p) => p.category))].sort()], [projects]);
  const list = useMemo(() => {
    const f = projects.filter((p) => (cat === "All" || p.category === cat) && (!q || `${p.name} ${p.tagline} ${p.category}`.toLowerCase().includes(q.toLowerCase())) && (sort !== "joined" || p.joined));
    if (sort === "new") f.sort((a, b) => (b.approvedAt ?? "").localeCompare(a.approvedAt ?? ""));
    else if (sort === "members") f.sort((a, b) => b.members - a.members);
    else f.sort((a, b) => b.rep - a.rep);
    return f;
  }, [projects, sort, q, cat]);

  return (
    <Window open={open} onClose={onClose} label="Browse projects"
      head={<div className={u.sideHead}><img src="/ui/app-2.webp" alt="" /><div><b>Browse</b><small>{plural(projects.length, "project")} in the city</small></div></div>}
      nav={[{ group: "Projects" }, { id: "rep", label: "Most reputed", icon: "star" }, { id: "new", label: "Newest", icon: "sparkle" }, { id: "members", label: "Biggest communities", icon: "people" }, { id: "joined", label: "Joined", icon: "check" }, { group: "Categories" }, ...cats.slice(0, 9).map((c) => ({ id: `c:${c}`, label: c, icon: c === "All" ? "grid" : "building" }))]}
      active={slug ? undefined : sort} onNav={(id) => {
        if (id.startsWith("c:")) setCat(id.slice(2));
        else setSort(id as Sort);
        if (slug) go({ kind: "browse" });
      }}>
      {slug ? (
        <ProjectDetail key={slug} slug={slug} onBack={() => go({ kind: "browse" })} />
      ) : (
        <>
          <Head title={sort === "joined" ? "Joined projects" : cat === "All" ? "Browse projects" : cat} sub="Real companies with a building in the city. Open one to meet the team." />
          <div className={u.scroll}>
            <div className={u.toolbar}>
              <label className={u.search}><Icon name="search" /><input className={u.input} placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} /></label>
              <Seg inline value={sort} options={[["rep", "Top"], ["new", "New"], ["members", "Members"]]} onChange={setSort} />
            </div>
            {!projects.length ? (
              <div className={u.grid}>{Array.from({ length: 6 }, (_, i) => <div key={i} className={u.skeleton} />)}</div>
            ) : !list.length ? (
              <Empty img="/ui/app-15.webp" title="Nothing here yet">Try another search or category.</Empty>
            ) : (
              <div className={u.grid}>
                {list.map((p, i) => <ProjectCard key={p.slug} p={p} i={i} onOpen={() => go({ kind: "browse", slug: p.slug })} />)}
              </div>
            )}
          </div>
        </>
      )}
    </Window>
  );
}

function ProjectCard({ p, i, onOpen }: { p: Card; i: number; onOpen: () => void }) {
  const join = useJoin(p.slug);
  return (
    <div className={cx(u.frame, u.rise, u.wheel)} style={{ ["--i" as string]: Math.min(i, 12) }}>
      <div className={u.pcard} role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
        <div className={u.pcardImg}>
          <img src={p.banner} alt="" loading="lazy" />
          {p.logo && <img className={u.pcardLogo} src={p.logo} alt="" />}
          <span className={u.pcardRep} title="Reputation"><Icon name="star" fill />{p.rep}</span>
        </div>
        <div className={u.pcardBody}>
          <div className={u.nameRow}><span>{p.name}</span>{p.verified && <Verified />}</div>
          <div className={u.mono}>{p.category}{p.location ? ` · ${p.location}` : ""}</div>
          <p className={u.desc}>{p.tagline}</p>
          <div className={u.pcardFoot}>
            <span><b>{p.members}</b> members</span>
            <span><Icon name="up" /><b>{p.votes}</b></span>
            {p.mine ? (
              <span className={cx(u.chip)}>Yours</span>
            ) : (
              <button className={cx(u.btn, u.btnSm, p.joined && u.btnSoft)} onClick={(e) => { e.stopPropagation(); join(!p.joined); }}>
                {p.joined ? <><Icon name="check" />Joined</> : <>Join <Icon name="plus" /></>}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Join or leave a project's community, keeping the shared list in step. */
function useJoin(slug: string) {
  const { needAccount, setProjects, toast } = useShell();
  return useCallback(async (on: boolean) => {
    if (needAccount("join")) return false;
    setProjects((ps) => ps.map((p) => (p.slug === slug ? { ...p, joined: on, members: p.members + (on ? 1 : -1) } : p)));
    const r = await api(`/api/projects/${slug}`, { action: on ? "join" : "leave" });
    if (!r.ok) {
      setProjects((ps) => ps.map((p) => (p.slug === slug ? { ...p, joined: !on, members: p.members - (on ? 1 : -1) } : p)));
      toast(r.data.error ?? "Couldn't do that.");
      return false;
    }
    toast(on ? "Joined. Its chat is in your Joined tab." : "Left the community.");
    return true;
  }, [slug, needAccount, setProjects, toast]);
}

export function ProjectDetail({ slug, onBack }: { slug: string; onBack?: () => void }) {
  const { me, needAccount, toast, setProjects, openChat, joinMeeting, open: go } = useShell();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [donating, setDonating] = useState(false);
  const join = useJoin(slug);
  const load = useCallback(async () => {
    const r = await api<Detail>(`/api/projects/${slug}`);
    if (r.ok) setD(r.data);
    else setErr(r.data.error ?? "Couldn't open this project.");
  }, [slug]);
  useEffect(() => {
    load();
  }, [load]);

  async function vote(v: 1 | -1) {
    if (!d || needAccount("vote")) return;
    const value = d.myVote === v ? 0 : v;
    const r = await api<{ votes: number; mine: number }>(`/api/rooms/${slug}/vote`, { value });
    if (!r.ok) return toast(r.data.error ?? "Couldn't vote.");
    setD({ ...d, votes: r.data.votes, myVote: r.data.mine });
    setProjects((ps) => ps.map((p) => (p.slug === slug ? { ...p, votes: r.data.votes, myVote: r.data.mine } : p)));
    window.dispatchEvent(new CustomEvent("vt-voted", { detail: { slug, votes: r.data.votes } }));
  }

  if (err) return <><Head title="Project" onBack={onBack} /><Empty img="/ui/app-15.webp" title={err} /></>;
  if (!d) return <><Head title="" onBack={onBack} /><Spinner /></>;
  const p = d.profile;
  return (
    <>
      <Head title={p.name} sub={p.category} onBack={onBack} />
      <div className={cx(u.scroll, u.pane)}>
        <div className={u.hero} style={{ backgroundImage: `url(${d.banner})` }} />
        <img className={u.heroLogo} src={p.logo ?? "/ui/app-3.webp"} alt="" />
        <div className={u.detailHead}>
          <div style={{ flex: 1, minWidth: "16rem" }}>
            <h1>{p.name}{d.verified && <Verified />}</h1>
            <p>{p.tagline}</p>
          </div>
          <div className={u.actions}>
            <div className={u.vote} aria-label="Votes">
              <button className={d.myVote > 0 ? u.voteUp : undefined} onClick={() => vote(1)} aria-label="Upvote" aria-pressed={d.myVote > 0}><Icon name="up" fill={d.myVote > 0} /></button>
              <b>{d.votes}</b>
              <button className={d.myVote < 0 ? u.voteDown : undefined} onClick={() => vote(-1)} aria-label="Downvote" aria-pressed={d.myVote < 0}><Icon name="down" fill={d.myVote < 0} /></button>
            </div>
            {d.isOwner ? (
              <button className={u.btn} onClick={() => go({ kind: "studio", slug })}><Icon name="gear" />Manage</button>
            ) : (
              <button className={cx(u.btn, d.isMember && u.btnSoft)} onClick={async () => { if (await join(!d.isMember)) setD({ ...d, isMember: !d.isMember }); }}>
                {d.isMember ? <><Icon name="check" />Joined</> : <><Icon name="plus" />Join community</>}
              </button>
            )}
            {(d.isMember || d.isOwner) && <button className={cx(u.btn, u.btnLight)} onClick={() => openChat(`clan:${slug}`)}><Icon name="chat" />Chat</button>}
            <button className={cx(u.btn, u.btnLight)} onClick={() => setDonating((v) => !v)}><Icon name="coin" />Donate</button>
            {p.ctaUrl && <a className={cx(u.btn, u.btnLight)} href={p.ctaUrl} target="_blank" rel="noopener noreferrer">{p.ctaLabel || "Visit"}<Icon name="arrow" /></a>}
          </div>
        </div>
        {donating && <Donate slug={slug} name={p.name} onDone={() => { setDonating(false); load(); }} />}
        {d.liveMeeting && (
          <div className={u.box} style={{ marginTop: "1.2rem", display: "flex", alignItems: "center", gap: "0.8rem" }}>
            <span className={u.liveDot} /><b style={{ flex: 1 }}>Live now: {d.liveMeeting.title}</b>
            <button className={cx(u.btn, u.btnMint)} onClick={() => joinMeeting(d.liveMeeting!.id)}><Icon name="video" />Join meeting</button>
          </div>
        )}

        <div className={u.cols}>
          <div>
            <div className={u.box}>
              <h3>About</h3>
              <p className={u.prose}>{d.about}</p>
              {(p.audience || p.problem || p.price || p.stat) && (
                <div className={u.chips} style={{ marginTop: "0.9rem" }}>
                  {p.audience && <span className={u.chip}>For {p.audience}</span>}
                  {p.price && <span className={u.chip}>{p.price}</span>}
                  {p.stat && <span className={u.chip}>{p.stat}</span>}
                  {p.location && <span className={u.chip}><Icon name="pin" />{p.location}</span>}
                </div>
              )}
            </div>
            {!!p.featured?.length && (
              <div className={u.box}>
                <h3>Featured</h3>
                {p.featured.map((f, i) => (
                  <div key={i} className={u.item} style={{ padding: "0.6rem 0" }}>
                    <div className="grow" style={{ flex: 1 }}><b>{f.title}</b><small>{f.description}</small></div>
                    {f.url && <a className={cx(u.btn, u.btnSoft, u.btnSm)} href={f.url} target="_blank" rel="noopener noreferrer">Open<Icon name="arrow" /></a>}
                  </div>
                ))}
              </div>
            )}
            {!!p.updates?.length && (
              <div className={u.box}>
                <h3>Updates</h3>
                {p.updates.map((x, i) => (
                  <div key={i} className={u.item} style={{ padding: "0.55rem 0" }}>
                    <div style={{ flex: 1 }}><small>{x.date}</small>{x.text}</div>
                  </div>
                ))}
              </div>
            )}
            <div className={u.box}>
              <h3>Discussion · {d.stats.comments}</h3>
              <Comments slug={slug} list={d.comments} votes={d.myCommentVotes} canModerate={d.isOwner} onChange={load} />
            </div>
          </div>
          <div>
            <div className={u.box}>
              <h3>Reputation</h3>
              <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", marginBottom: "0.8rem" }}>
                <span className={u.bigScore} style={{ fontSize: "2.4rem" }}>{d.stats.rep}</span><span className={u.muted}>/ 1000</span>
              </div>
              <div className={u.stats}>
                <div className={u.stat}><b>{d.stats.up}</b><small>Upvotes</small></div>
                <div className={u.stat}><b>{d.stats.down}</b><small>Downvotes</small></div>
                <div className={u.stat}><b>{d.stats.members}</b><small>Members</small></div>
                <div className={u.stat}><b>{d.stats.active}</b><small>Active this week</small></div>
              </div>
            </div>
            {!!d.meetings.length && (
              <div className={u.box}>
                <h3>Upcoming meetings</h3>
                {d.meetings.slice(0, 3).map((m) => (
                  <div key={m.id} className={u.item} style={{ padding: "0.55rem 0" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>{m.title}</b>
                      <small>{fmtDate(m.startsAt, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · {m.going} going</small>
                    </div>
                    <Rsvp slug={slug} m={m} onChange={load} />
                  </div>
                ))}
              </div>
            )}
            <div className={u.box}>
              <h3>Team</h3>
              {d.owners.map((o) => (
                <button key={o.id} className={u.row} onClick={() => go({ kind: "hub", tab: "builders", id: o.id })} style={{ padding: "0.4rem" }}>
                  <img src={o.avatar} alt="" className={u.round} style={{ borderRadius: "50%" }} />
                  <div className={u.rowMain}><b>{o.name}</b><small>{o.headline || "Owner"}</small></div>
                </button>
              ))}
              {!d.owners.length && p.owner && <div className={u.muted}>{p.owner}</div>}
            </div>
            <div className={u.box}>
              <h3>Members · {d.members.length}</h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                {d.members.slice(0, 24).map((m) => (
                  <img key={m.id} src={m.avatar} alt={m.name} title={m.name} style={{ width: "2.1rem", height: "2.1rem", borderRadius: "50%", cursor: "pointer", outline: m.online ? "2px solid #34c759" : undefined, outlineOffset: 1 }}
                    onClick={() => go({ kind: "hub", tab: "builders", id: m.id })} />
                ))}
                {!d.members.length && <span className={u.muted} style={{ fontSize: "0.88rem" }}>Be the first to join.</span>}
              </div>
            </div>
            {!!d.links.length && (
              <div className={u.box}>
                <h3>Links</h3>
                <div className={u.chips}>{d.links.map((l, i) => <a key={i} className={u.chip} href={l.url} target="_blank" rel="noopener noreferrer"><Icon name="link" />{l.label}</a>)}</div>
              </div>
            )}
            {me?.admin && <div className={u.mono} style={{ padding: "0 0.3rem" }}>Admin · {d.approvedAt ? `approved ${timeAgo(d.approvedAt)} ago` : "not approved"}</div>}
          </div>
        </div>
      </div>
    </>
  );
}

export function Rsvp({ slug, m, onChange }: { slug: string; m: { id: string; rsvp: boolean }; onChange: () => void }) {
  const { needAccount, toast } = useShell();
  return (
    <button className={cx(u.btn, u.btnSm, m.rsvp ? u.btnSoft : u.btnLight)} onClick={async () => {
      if (needAccount("meet")) return;
      const r = await api(`/api/projects/${slug}`, { action: "rsvp", id: m.id, going: !m.rsvp });
      if (!r.ok) return toast(r.data.error ?? "Couldn't RSVP.");
      toast(m.rsvp ? "You're no longer going." : "You're going. See you there!");
      onChange();
    }}>{m.rsvp ? <><Icon name="check" />Going</> : "RSVP"}</button>
  );
}

function Donate({ slug, name, onDone }: { slug: string; name: string; onDone: () => void }) {
  const { toast } = useShell();
  const [amount, setAmount] = useState(10);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className={cx(u.box, u.pane)} style={{ marginTop: "1.2rem" }}>
      <h3>Support {name}</h3>
      <div className={u.chips} style={{ marginBottom: "0.8rem" }}>
        {[5, 10, 25, 50, 100].map((a) => <button key={a} className={cx(u.chip, amount === a && u.chipOn)} onClick={() => setAmount(a)}>${a}</button>)}
      </div>
      <input className={u.input} placeholder="Add a message (optional)" maxLength={200} value={msg} onChange={(e) => setMsg(e.target.value)} />
      <div style={{ display: "flex", alignItems: "center", gap: "0.8rem", marginTop: "0.8rem" }}>
        <button className={cx(u.btn, u.btnMint)} disabled={busy} onClick={async () => {
          setBusy(true);
          const [r] = await Promise.all([api(`/api/projects/${slug}`, { action: "donate", amount, message: msg }), new Promise((ok) => setTimeout(ok, 900))]);
          setBusy(false);
          if (!r.ok) return toast(r.data.error ?? "Couldn't donate.");
          toast(`Thank you! $${amount} sent to ${name} (test mode).`);
          onDone();
        }}>{busy ? <><span className={u.spin} />Processing…</> : <>Donate ${amount}</>}</button>
        <span className={u.mono}>Test mode · simulated, nothing is charged</span>
      </div>
    </div>
  );
}

// ---------- comments ----------
function Comments({ slug, list, votes, canModerate, onChange }: { slug: string; list: C[]; votes: Record<string, number>; canModerate: boolean; onChange: () => void }) {
  const { me, needAccount, toast } = useShell();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState(votes);
  const [items, setItems] = useState(list);
  const [sort, setSort] = useState<"top" | "new">("top");
  useEffect(() => { setItems(list); setMine(votes); }, [list, votes]);

  const kids = useMemo(() => {
    const m = new Map<string | null, C[]>();
    for (const c of items) m.set(c.parentId, [...(m.get(c.parentId) ?? []), c]);
    for (const v of m.values()) v.sort(sort === "new" ? (a, b) => b.at.localeCompare(a.at) : (a, b) => b.up - b.down - (a.up - a.down) || a.at.localeCompare(b.at));
    return m;
  }, [items, sort]);

  async function post(body: string, parentId: string | null) {
    if (needAccount("chat")) return false;
    const r = await api(`/api/projects/${slug}`, { action: "comment", body, parentId });
    if (!r.ok) {
      toast(r.data.error ?? "Couldn't post.");
      return false;
    }
    onChange();
    return true;
  }
  async function vote(c: C, v: 1 | -1) {
    if (needAccount("vote")) return;
    const value = (mine[c.id] ?? 0) === v ? 0 : v;
    const r = await api<{ comment: C }>(`/api/projects/${slug}`, { action: "commentVote", id: c.id, value });
    if (!r.ok) return toast(r.data.error ?? "Couldn't vote.");
    setMine((m) => ({ ...m, [c.id]: value }));
    setItems((xs) => xs.map((x) => (x.id === c.id ? { ...x, up: r.data.comment.up, down: r.data.comment.down } : x)));
  }
  async function del(c: C) {
    const r = await api(`/api/projects/${slug}`, { action: "deleteComment", id: c.id });
    if (!r.ok) return toast(r.data.error ?? "Couldn't delete.");
    onChange();
  }

  return (
    <div>
      <form className={u.cForm} onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        if (await post(text, null)) setText("");
        setBusy(false);
      }}>
        <textarea className={u.input} placeholder={me ? "Share your thoughts" : "Sign in to join the discussion"} value={text} maxLength={2000}
          onFocus={(e) => { if (!me) { e.currentTarget.blur(); needAccount("chat"); } }} onChange={(e) => setText(e.target.value)} />
        <div className={u.cFormRow}>
          <Seg inline value={sort} options={[["top", "Top"], ["new", "New"]]} onChange={setSort} />
          <span style={{ flex: 1 }} />
          <button className={u.btn} disabled={busy || !text.trim()}>Comment</button>
        </div>
      </form>
      {!items.length && <div className={u.muted} style={{ fontSize: "0.9rem", textAlign: "center", padding: "1rem" }}>No comments yet. Start the conversation.</div>}
      <div className={u.thread}>
        {(kids.get(null) ?? []).map((c) => <Comment key={c.id} c={c} kids={kids} mine={mine} depth={0} onVote={vote} onReply={post} onDelete={del} canModerate={canModerate} meId={me?.id} />)}
      </div>
    </div>
  );
}

function Comment({ c, kids, mine, depth, onVote, onReply, onDelete, canModerate, meId }: {
  c: C; kids: Map<string | null, C[]>; mine: Record<string, number>; depth: number; onVote: (c: C, v: 1 | -1) => void;
  onReply: (body: string, parentId: string) => Promise<boolean>; onDelete: (c: C) => void; canModerate: boolean; meId?: string;
}) {
  const [folded, setFolded] = useState(false);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const children = kids.get(c.id) ?? [];
  const v = mine[c.id] ?? 0;
  return (
    <div className={u.comment}>
      <div className={u.cRail}>
        {c.user ? <img src={c.user.avatar} alt="" /> : <span style={{ width: "1.9rem", height: "1.9rem", borderRadius: "50%", background: "rgba(0,0,0,.08)" }} />}
        {!folded && children.length > 0 && <button className={u.cLine} onClick={() => setFolded(true)} aria-label="Collapse thread" />}
      </div>
      <div className={u.cBody}>
        <div className={u.cMeta}><b>{c.user?.name ?? "[deleted]"}</b><span>{timeAgo(c.at)}</span>{folded && <button className={u.chip} style={{ height: "1.4rem" }} onClick={() => setFolded(false)}>+{children.length} more</button>}</div>
        {!folded && (
          <>
            <p className={u.cText}>{c.deleted ? <i className={u.muted}>This comment was deleted.</i> : c.body}</p>
            {!c.deleted && (
              <div className={u.cBar}>
                <button onClick={() => onVote(c, 1)} className={v > 0 ? u.voteUp : undefined} aria-label="Upvote"><Icon name="up" fill={v > 0} /></button>
                <span className="score" style={{ minWidth: "1.4rem", textAlign: "center", color: "var(--ink)" }}>{c.up - c.down}</span>
                <button onClick={() => onVote(c, -1)} className={v < 0 ? u.voteDown : undefined} aria-label="Downvote"><Icon name="down" fill={v < 0} /></button>
                {depth < 6 && <button onClick={() => setReplying((r) => !r)}><Icon name="reply" />Reply</button>}
                {(c.userId === meId || canModerate) && <button onClick={() => onDelete(c)}><Icon name="trash" />Delete</button>}
              </div>
            )}
            {replying && (
              <form className={u.cForm} style={{ marginTop: "0.4rem" }} onSubmit={async (e) => {
                e.preventDefault();
                if (text.trim() && (await onReply(text, c.id))) {
                  setText("");
                  setReplying(false);
                }
              }}>
                <textarea className={u.input} autoFocus placeholder={`Reply to ${c.user?.name ?? "this"}`} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} style={{ minHeight: "3.5rem" }} />
                <div className={u.cFormRow}>
                  <button type="button" className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => setReplying(false)}>Cancel</button>
                  <button className={cx(u.btn, u.btnSm)} disabled={!text.trim()}>Reply</button>
                </div>
              </form>
            )}
            {children.map((k) => <Comment key={k.id} c={k} kids={kids} mine={mine} depth={depth + 1} onVote={onVote} onReply={onReply} onDelete={onDelete} canModerate={canModerate} meId={meId} />)}
          </>
        )}
      </div>
    </div>
  );
}
