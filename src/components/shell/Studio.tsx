"use client";
// v16: the project page for its owners and co-owners. Community (Main Chat, Meetings like Calendar, Members) and
// Project Details (an X-style public profile, Donations with the reputation score, Chat Settings).
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, timeAgo } from "@/components/community/client";
import ChatThread from "./Chat";
import { Empty, Head, Icon, Spinner, Toggle, Window, cx, fmtDate, plural, readFile, u } from "./kit";
import { useShell } from "./Shell";
import type { Profile } from "@/lib/types";

type P = { id: string; name: string; avatar: string; headline: string; online: boolean; admin: boolean };
type Meet = { id: string; title: string; agenda: string; startsAt: string; minutes: number; host: P; going: number; rsvp: boolean };
type Back = {
  chat: { theme: string; censor: boolean; blocked: string[] }; coOwners: string[]; links: { label: string; url: string }[]; about: string; bannerRef: string;
  blocked: P[]; active: (P & { messages: number })[]; donated: number; bells: number;
  donations: { id: string; name: string; amount: number; message: string; at: string; avatar: string | null }[];
};
type Detail = {
  slug: string; profile: Profile; banner: string; about: string; links: { label: string; url: string }[]; theme: string; verified: boolean;
  votes: number; stats: { rep: number; up: number; down: number; members: number; active: number; comments: number; donated: number };
  owners: P[]; members: P[]; isOwner: boolean; meetings: Meet[]; liveMeeting: { id: string; title: string } | null; back?: Back;
};
const THEMES: [string, string, string][] = [["mint", "Mint", "#10b981"], ["ocean", "Ocean", "#0a84ff"], ["violet", "Violet", "#8b5cf6"], ["sunset", "Sunset", "#ff7a45"], ["graphite", "Graphite", "#48484a"]];

export default function Studio({ open, slug, tab, onClose }: { open: boolean; slug?: string; tab?: string; onClose: () => void }) {
  const { me, open: go } = useShell();
  const owned = me?.owned ?? [];
  const [cur, setCur] = useState(slug ?? owned[0]?.slug);
  const [t, setT] = useState(tab ?? "chat");
  const [d, setD] = useState<Detail | null>(null);
  useEffect(() => {
    if (open) {
      setCur(slug ?? owned[0]?.slug);
      setT(tab ?? "chat");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slug, tab]);
  const load = useCallback(async () => {
    if (!cur) return;
    const r = await api<Detail>(`/api/projects/${cur}`);
    if (r.ok) setD(r.data);
  }, [cur]);
  useEffect(() => {
    if (open) {
      setD(null);
      load();
    }
  }, [open, load]);

  const p = owned.find((o) => o.slug === cur);
  const nav = [
    ...(owned.length > 1 ? [{ group: "Your projects" }, ...owned.map((o) => ({ id: `p:${o.slug}`, label: o.name, img: o.logo ?? "/ui/app-3.webp" }))] : []),
    { group: "Community" },
    { id: "chat", label: "Main Chat", icon: "chat" },
    { id: "meetings", label: "Meetings", icon: "calendar", count: d?.meetings.length },
    { id: "members", label: "Members", icon: "people", count: d?.members.length },
    { group: "Project details" },
    { id: "profile", label: "Profile", icon: "edit" },
    { id: "donations", label: "Donations", icon: "coin" },
    { id: "settings", label: "Chat Settings", icon: "gear" },
  ];
  return (
    <Window open={open} onClose={onClose} label="Your project" active={t} nav={nav}
      onNav={(id) => (id.startsWith("p:") ? (setCur(id.slice(2)), setT("chat")) : setT(id))}
      head={<div className={u.sideHead}><img src={p?.logo ?? "/ui/app-3.webp"} alt="" /><div><b>{p?.name ?? "Your project"}</b><small>{d ? `Reputation ${d.stats.rep}` : "Owner"}</small></div></div>}
      foot={<>
        {cur && <button className={u.navItem} onClick={() => go({ kind: "browse", slug: cur })}><Icon name="eye" />View public page</button>}
        {/* v18.3: one member, several projects */}
        {me?.progress ? (
          <a className={cx(u.navItem, u.navAdd)} href={`/dashboard?project=${me.progress.slug}`}>
            <Icon name={me.progress.status === "pending" ? "clock" : "plus"} />
            {me.progress.status === "pending" ? "Check status" : me.progress.sentBack ? "Changes needed" : "Continue new project"}
            <small>{me.progress.name}</small>
          </a>
        ) : (
          <a className={cx(u.navItem, u.navAdd)} href="/dashboard?new=1"><Icon name="plus" />Add another project</a>
        )}
      </>}>
      {!cur ? (
        <Empty img="/ui/app-11.webp" title="No project yet">List your company to get a building and a community.</Empty>
      ) : !d ? (
        <Spinner />
      ) : !d.isOwner || !d.back ? (
        <Empty img="/ui/app-14.webp" title="Only this project's owners can open this page." />
      ) : (
        <div key={`${cur}:${t}`} className={u.pane} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
          {t === "chat" && <MainChat d={d} />}
          {t === "meetings" && <Meetings d={d} reload={load} />}
          {t === "members" && <Members d={d} reload={load} />}
          {t === "profile" && <PageEdit d={d} reload={load} />}
          {t === "donations" && <Donations d={d} />}
          {t === "settings" && <Settings d={d} reload={load} />}
        </div>
      )}
    </Window>
  );
}

function useAct(slug: string, reload: () => void) {
  const { toast } = useShell();
  return useCallback(async (body: Record<string, unknown>, ok?: string) => {
    const r = await api(`/api/projects/${slug}`, body);
    if (!r.ok) {
      toast(r.data.error ?? "Couldn't save that.");
      return false;
    }
    if (ok) toast(ok);
    reload();
    return true;
  }, [slug, reload, toast]);
}

function MainChat({ d }: { d: Detail }) {
  const { joinMeeting, open: go } = useShell();
  return (
    <>
      <Head title="Main Chat" sub={`${plural(d.members.length, "member")} · ${d.back!.bells} with reminders on`}
        right={d.liveMeeting ? <button className={cx(u.btn, u.btnMint)} onClick={() => joinMeeting(d.liveMeeting!.id)}><Icon name="video" />Join live meeting</button>
          : <button className={cx(u.btn, u.btnLight)} onClick={() => go({ kind: "studio", slug: d.slug, tab: "meetings" })}><Icon name="calendar" />Meetings</button>} />
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", margin: "0 1.75rem 1.5rem", background: "#fff", borderRadius: "1rem", boxShadow: "var(--ring)", overflow: "hidden" }}>
        <ChatThread channel={`clan:${d.slug}`} theme={d.back!.chat.theme} placeholder={`Message ${d.profile.name}`} onPerson={(id) => go({ kind: "hub", tab: "builders", id })} />
      </div>
    </>
  );
}

// ---------- meetings (Calendar) ----------
function Meetings({ d, reload }: { d: Detail; reload: () => void }) {
  const act = useAct(d.slug, reload);
  const { joinMeeting } = useShell();
  const [month, setMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [sel, setSel] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const key = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const marked = useMemo(() => new Set(d.meetings.map((m) => key(new Date(m.startsAt)))), [d.meetings]);
  const days = useMemo(() => {
    const start = new Date(month);
    start.setDate(1 - ((start.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);
  const today = key(new Date());
  const shown = sel ? d.meetings.filter((m) => key(new Date(m.startsAt)) === sel) : d.meetings;
  return (
    <>
      <Head title="Meetings" sub="Plan calls with your community. Members who turn on the bell in your chat get reminders."
        right={<button className={u.btn} onClick={() => setCreating((c) => !c)}><Icon name="plus" />New meeting</button>} />
      <div className={u.scroll}>
        {creating && <NewMeeting day={sel} onCancel={() => setCreating(false)} onSave={async (m) => { if (await act({ action: "schedule", ...m }, "Meeting scheduled. Your chat has been told.")) setCreating(false); }} />}
        <div className={u.cal}>
          <div className={u.month}>
            <div className={u.monthHead}>
              <button className={u.iconBtn} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><Icon name="back" /></button>
              <div>{month.toLocaleString(undefined, { month: "long" })} <span>{month.getFullYear()}</span></div>
              <button className={u.iconBtn} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><Icon name="chevron" /></button>
            </div>
            <div className={u.days}>
              {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => <i key={i}>{x}</i>)}
              {days.map((x) => {
                const k = key(x);
                return (
                  <button key={k} className={cx(u.day, x.getMonth() !== month.getMonth() && u.dayOut, k === today && u.today, k === sel && u.daySel, marked.has(k) && u.dayDot)}
                    onClick={() => setSel(sel === k ? null : k)}>{x.getDate()}</button>
                );
              })}
            </div>
          </div>
          <div>
            {!shown.length ? (
              <Empty img="/ui/app-7.webp" title={sel ? "Nothing on this day" : "No meetings planned"}>Schedule one and your members will see it on your page and in the chat.</Empty>
            ) : shown.map((m, i) => (
              <div key={m.id} className={u.meet} style={{ ["--i" as string]: i }}>
                <div className={u.meetDate}><small>{fmtDate(m.startsAt, { month: "short" }).toUpperCase()}</small><b>{new Date(m.startsAt).getDate()}</b></div>
                <div className={u.meetMain}>
                  <h4>{m.title}</h4>
                  <div className={u.meetTime}><Icon name="clock" />{fmtDate(m.startsAt, { weekday: "long", hour: "numeric", minute: "2-digit" })} – {fmtDate(new Date(Date.parse(m.startsAt) + m.minutes * 60_000).toISOString(), { hour: "numeric", minute: "2-digit" })} · {m.minutes} min</div>
                  {m.agenda && <p className={u.meetAgenda}>{m.agenda}</p>}
                  <div className={u.meetFoot}>
                    <span className={u.chip}><Icon name="people" />{m.going} going</span>
                    <span className={u.chip}><img src={m.host.avatar} alt="" style={{ width: "1.2rem", height: "1.2rem", borderRadius: "50%" }} />{m.host.name}</span>
                    <span style={{ flex: 1 }} />
                    <button className={cx(u.btn, u.btnLight, u.btnSm)} onClick={() => act({ action: "notify", id: m.id }, "Reminder sent to the chat.")}><Icon name="bell" />Notify</button>
                    {Date.parse(m.startsAt) - Date.now() < 15 * 60_000 && <button className={cx(u.btn, u.btnMint, u.btnSm)} onClick={async () => {
                      const r = await api<{ meeting: { id: string } }>("/api/community/meet", { slug: d.slug, title: m.title });
                      if (r.ok) joinMeeting(r.data.meeting.id);
                    }}><Icon name="video" />Start</button>}
                    <button className={cx(u.btn, u.btnRed, u.btnSm)} onClick={() => act({ action: "cancelMeeting", id: m.id }, "Meeting cancelled.")}>Cancel</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function NewMeeting({ day, onSave, onCancel }: { day: string | null; onSave: (m: { title: string; agenda: string; startsAt: string; minutes: number }) => void; onCancel: () => void }) {
  const init = useMemo(() => {
    const base = day ? (() => { const [y, m, dd] = day.split("-").map(Number); return new Date(y, m, dd, 17, 0); })() : new Date(Date.now() + 86400_000);
    if (!day) base.setHours(17, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return { date: `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`, time: `${pad(base.getHours())}:${pad(base.getMinutes())}` };
  }, [day]);
  const [title, setTitle] = useState("");
  const [agenda, setAgenda] = useState("");
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [minutes, setMinutes] = useState(30);
  return (
    <form className={cx(u.box, u.pane)} onSubmit={(e) => {
      e.preventDefault();
      onSave({ title, agenda, startsAt: new Date(`${date}T${time}`).toISOString(), minutes });
    }}>
      <h3>New meeting</h3>
      <label className={u.field}>Topic<input className={u.input} required minLength={2} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Monthly community call" autoFocus /></label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.8rem" }}>
        <label className={u.field}>Date<input className={u.input} type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className={u.field}>Time<input className={u.input} type="time" required value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <label className={u.field}>Length
          <select className={u.input} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select>
        </label>
      </div>
      <label className={u.field}>Agenda <small>optional</small><textarea className={u.input} maxLength={600} value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder="What you'll cover" /></label>
      <div className={u.cFormRow}><button type="button" className={cx(u.btn, u.btnSoft)} onClick={onCancel}>Cancel</button><button className={u.btn}>Schedule</button></div>
    </form>
  );
}

function Members({ d, reload }: { d: Detail; reload: () => void }) {
  const act = useAct(d.slug, reload);
  const { me, open: go } = useShell();
  const ownerIds = new Set(d.owners.map((o) => o.id));
  const main = d.owners[0]?.id === me?.id || me?.admin;
  return (
    <>
      <Head title="Members" sub={`${plural(d.members.length, "person")} in ${d.profile.name}'s community`} />
      <div className={u.scroll}>
        <div className={u.group}>
          {d.members.map((m) => (
            <div key={m.id} className={u.item}>
              <img src={m.avatar} alt="" style={{ outline: m.online ? "2px solid #34c759" : undefined, outlineOffset: 1 }} />
              <div className="grow" style={{ flex: 1, minWidth: 0 }}><b>{m.name}</b><small>{ownerIds.has(m.id) ? (d.owners[0]?.id === m.id ? "Owner" : "Co-owner") : m.headline || (m.online ? "Online" : "Member")}</small></div>
              <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => go({ kind: "hub", tab: "builders", id: m.id })}>Profile</button>
              {main && m.id !== d.owners[0]?.id && (
                <button className={cx(u.btn, u.btnLight, u.btnSm)} onClick={() => act({ action: "coOwner", userId: m.id, on: !ownerIds.has(m.id) }, ownerIds.has(m.id) ? "Co-owner removed." : `${m.name} is now a co-owner.`)}>
                  {ownerIds.has(m.id) ? "Remove co-owner" : "Make co-owner"}
                </button>
              )}
              {!ownerIds.has(m.id) && <button className={cx(u.btn, u.btnRed, u.btnSm)} onClick={() => act({ action: "block", userId: m.id, on: true }, `${m.name} is blocked.`)}>Block</button>}
            </div>
          ))}
          {!d.members.length && <div className={u.item} style={{ justifyContent: "center", minHeight: "5rem", textAlign: "center" }}><span className={u.muted}>No members yet. Share your page so people can join.</span></div>}
        </div>
      </div>
    </>
  );
}

function PageEdit({ d, reload }: { d: Detail; reload: () => void }) {
  const act = useAct(d.slug, reload);
  const b = d.back!;
  const [about, setAbout] = useState(b.about || d.profile.story);
  const [links, setLinks] = useState(b.links.length ? b.links : [{ label: "", url: "" }]);
  const [banner, setBanner] = useState(b.bannerRef);
  const [preview, setPreview] = useState(d.banner);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <Head title="Profile" sub="How your project looks in Browse Projects. Banner, about and links go live straight away."
        right={<a className={cx(u.btn, u.btnLight)} href={`/dashboard?project=${d.slug}`}><Icon name="edit" />Edit listing</a>} />
      <div className={u.scroll}>
        <div className={u.xBanner} style={{ backgroundImage: `url(${preview})` }} />
        <img className={u.heroLogo} src={d.profile.logo ?? "/ui/app-3.webp"} alt="" />
        <div className={u.xName}>{d.profile.name}</div>
        <p className={u.muted} style={{ margin: "0.2rem 0 1.2rem" }}>{d.profile.tagline} · name, logo, tagline and building are changed in your listing (reviewed by the team).</p>
        <div className={u.groupTitle}>Banner</div>
        <div className={u.bannerPicks} style={{ gridTemplateColumns: "repeat(7, 1fr)", marginBottom: "1.2rem" }}>
          {Array.from({ length: 6 }, (_, i) => `banner-${i + 1}`).map((k) => (
            <button key={k} className={u.bannerPick} style={{ backgroundImage: `url(/ui/${k}.webp)`, outlineColor: banner === k ? "var(--mint)" : undefined }} onClick={() => { setBanner(k); setPreview(`/ui/${k}.webp`); }} aria-label={k} />
          ))}
          <label className={u.upload} style={{ borderRadius: "0.6rem", aspectRatio: "auto", height: "3.2rem" }}>
            <Icon name="plus" />
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try { const v = await readFile(f); setBanner(v); setPreview(v); } catch (x) { setErr((x as Error).message); }
            }} />
          </label>
        </div>
        <label className={u.field}>About<textarea className={u.input} style={{ minHeight: "9rem" }} maxLength={1200} value={about} onChange={(e) => setAbout(e.target.value)} /></label>
        <div className={u.groupTitle}>Links</div>
        {links.map((l, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "10rem 1fr auto", gap: "0.5rem", marginBottom: "0.5rem" }}>
            <input className={u.input} placeholder="Label" value={l.label} maxLength={40} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input className={u.input} placeholder="https://" value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
            <button className={u.iconBtn} style={{ height: "2.75rem", width: "2.75rem" }} onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label="Remove link"><Icon name="trash" /></button>
          </div>
        ))}
        {links.length < 6 && <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => setLinks([...links, { label: "", url: "" }])}><Icon name="plus" />Add link</button>}
        <div style={{ display: "flex", gap: "0.6rem", alignItems: "center", marginTop: "1.5rem" }}>
          <button className={cx(u.btn, u.btnLg)} disabled={busy} onClick={async () => {
            setBusy(true);
            setErr(null);
            await act({ action: "page", about, links: links.filter((l) => l.label.trim() && l.url.trim()), ...(banner !== b.bannerRef && { banner }) }, "Profile saved.");
            setBusy(false);
          }}>{busy ? <><span className={u.spin} />Saving…</> : "Save profile"}</button>
          {err && <span className={u.error}>{err}</span>}
        </div>
      </div>
    </>
  );
}

function Donations({ d }: { d: Detail }) {
  const { rules } = useShell();
  const b = d.back!;
  return (
    <>
      <Head title="Donations" sub="Support from your community, and how your reputation is built." />
      <div className={u.scroll}>
        <div className={u.cols} style={{ marginTop: 0 }}>
          <div>
            <div className={u.box}>
              <h3>Received</h3>
              <div className={u.bigScore}>${b.donated.toFixed(2)}</div>
              <div className={u.mono} style={{ marginTop: "0.4rem" }}>{plural(b.donations.length, "donation")} · test mode, nothing was charged</div>
            </div>
            <div className={u.group}>
              {b.donations.map((x) => (
                <div key={x.id} className={u.item}>
                  <img src={x.avatar ?? "/ui/app-12.webp"} alt="" />
                  <div className="grow" style={{ flex: 1, minWidth: 0 }}><b>{x.name}</b><small>{x.message || "No message"} · {timeAgo(x.at)}</small></div>
                  <b>${x.amount.toFixed(2)}</b>
                </div>
              ))}
              {!b.donations.length && <div className={u.item} style={{ justifyContent: "center", minHeight: "5rem", textAlign: "center" }}><span className={u.muted}>No donations yet. They show up here as they come in.</span></div>}
            </div>
          </div>
          <div>
            <div className={u.box}>
              <h3>Reputation score</h3>
              <div className={u.bigScore}>{d.stats.rep}</div>
              <div className={u.bar} style={{ margin: "0.8rem 0 1rem" }}><i style={{ width: `${d.stats.rep / 10}%` }} /></div>
              <div className={u.stats}>
                <div className={u.stat}><b>{d.stats.up}</b><small>Upvotes</small></div>
                <div className={u.stat}><b>{d.stats.down}</b><small>Downvotes</small></div>
                <div className={u.stat}><b>{d.stats.members}</b><small>Members</small></div>
                <div className={u.stat}><b>{d.stats.active}</b><small>Active this week</small></div>
              </div>
            </div>
            {rules && (
              <div className={u.box}>
                <h3>How it&apos;s worked out</h3>
                {rules.project.map((r) => <div key={r.label} className={u.item} style={{ minHeight: "2.4rem", padding: "0.3rem 0" }}><span style={{ flex: 1 }}>{r.label}</span><b>{r.value}</b></div>)}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Settings({ d, reload }: { d: Detail; reload: () => void }) {
  const act = useAct(d.slug, reload);
  const b = d.back!;
  return (
    <>
      <Head title="Chat Settings" sub="How your community chat looks and who can talk in it." />
      <div className={u.scroll} style={{ maxWidth: "46rem" }}>
        <div className={u.groupTitle}>Appearance</div>
        <div className={u.group}>
          <div className={u.item}>
            <div className="grow" style={{ flex: 1 }}><b>Chat colour</b><small>Used for names and the send button in your chat.</small></div>
            <div className={u.swatches}>
              {THEMES.map(([k, l, c]) => <button key={k} className={cx(u.swatch, b.chat.theme === k && u.swatchOn)} style={{ background: c }} title={l} aria-label={l} onClick={() => act({ action: "chat", theme: k })} />)}
            </div>
          </div>
        </div>
        <div className={u.groupTitle}>Safety</div>
        <div className={u.group}>
          <div className={u.item}>
            <div className="grow" style={{ flex: 1 }}><b>NSFW filter</b><small>Masks rude words in your chat (e.g. “f•••”).</small></div>
            <Toggle on={b.chat.censor} label="NSFW filter" onChange={(v) => act({ action: "chat", censor: v }, v ? "Filter on." : "Filter off.")} />
          </div>
        </div>
        <div className={u.groupTitle}>Blocked members</div>
        <div className={u.group}>
          {b.blocked.map((m) => (
            <div key={m.id} className={u.item}>
              <img src={m.avatar} alt="" />
              <div className="grow" style={{ flex: 1 }}><b>{m.name}</b><small>Can&apos;t post, join or comment</small></div>
              <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => act({ action: "block", userId: m.id, on: false }, `${m.name} is unblocked.`)}>Unblock</button>
            </div>
          ))}
          {!b.blocked.length && <div className={u.item} style={{ justifyContent: "center", minHeight: "5rem", textAlign: "center" }}><span className={u.muted}>Nobody is blocked.</span></div>}
        </div>
        <div className={u.groupTitle}>Most active</div>
        <div className={u.group}>
          {b.active.map((m, i) => (
            <div key={m.id} className={u.item}>
              <b style={{ width: "1.2rem", color: "var(--faint)" }}>{i + 1}</b>
              <img src={m.avatar} alt="" />
              <div className="grow" style={{ flex: 1 }}><b>{m.name}</b><small>{plural(m.messages, "message")}</small></div>
            </div>
          ))}
          {!b.active.length && <div className={u.item} style={{ justifyContent: "center", minHeight: "5rem", textAlign: "center" }}><span className={u.muted}>No messages yet.</span></div>}
        </div>
      </div>
    </>
  );
}
