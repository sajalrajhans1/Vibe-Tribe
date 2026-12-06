"use client";
// v16: Community Hub. Browse Builders (cards that tip away as they scroll, sorted by reputation or level), a
// builder's X-style profile with a heart and friend button, Friends with one-to-one messages, Friend Requests,
// Your Profile (picture, banner, headline, bio, links) and your Reputation.
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, dmChannel, type Friend, type State } from "@/components/community/client";
import ChatThread from "./Chat";
import { Empty, Head, Icon, Seg, Spinner, Verified, Window, cx, fmtDate, plural, readFile, u } from "./kit";
import { useShell } from "./Shell";

type B = {
  id: string; name: string; avatar: string; banner: string; headline: string; bio: string; links: { label: string; url: string }[]; location: string;
  online: boolean; admin: boolean; joinedAt: string; rep: number; level: 0 | 1 | 2; levelName: string; friends: number; hearts: number; projects: string[];
  hearted?: boolean; me?: boolean;
};
type Sort = "rep" | "l2" | "l1" | "new";

export default function Hub({ open, tab, id, dm, onClose }: { open: boolean; tab?: string; id?: string; dm?: string; onClose: () => void }) {
  const { me, pulse, open: go } = useShell();
  const [t, setT] = useState(tab ?? "builders");
  const [friends, setFriends] = useState<Friend[]>([]);
  const loadFriends = useCallback(async () => {
    const r = await api<State>("/api/community");
    if (r.ok) setFriends(r.data.friends);
  }, []);
  useEffect(() => {
    if (!open) return;
    setT(tab ?? (id ? "builders" : "builders"));
    if (me) loadFriends();
  }, [open, tab, id, me, loadFriends]);
  const requests = friends.filter((f) => f.status === "pending" && f.incoming);
  const accepted = friends.filter((f) => f.status === "accepted");
  const nav = [
    { group: "Vibe Tribe" },
    { id: "builders", label: "Browse Builders", icon: "people" },
    { group: "Your connections" },
    { id: "friends", label: "Friends", icon: "message", count: accepted.length },
    { id: "requests", label: "Friend Requests", icon: "inbox", count: requests.length || pulse?.requests },
    { group: "Profile" },
    { id: "profile", label: "Your Profile", icon: "user" },
    { id: "rep", label: "Reputation Score", icon: "laurel" },
  ];
  const setTab = (x: string) => {
    setT(x);
    go({ kind: "hub", tab: x });
  };
  return (
    <Window open={open} onClose={onClose} label="Community Hub" nav={nav} active={id ? "builders" : t} onNav={setTab}
      head={<div className={u.sideHead}><img src="/ui/app-4.webp" alt="" /><div><b>Community Hub</b><small>{me ? me.name : "Builders of Vibe Tribe"}</small></div></div>}
      foot={me && <button className={u.navItem} onClick={signOut}><Icon name="logout" />Sign out</button>}>
      <div key={`${t}:${id ?? ""}`} className={u.pane} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        {id ? <Builder id={id} friends={friends} onFriends={loadFriends} onBack={() => go({ kind: "hub", tab: "builders" })} />
          : !me && t !== "builders" ? <SignInFirst />
          : t === "friends" ? <Friends list={accepted} dm={dm} />
          : t === "requests" ? <Requests list={friends.filter((f) => f.status === "pending")} onChange={loadFriends} />
          : t === "profile" ? <YourProfile />
          : t === "rep" ? <Reputation />
          : <Builders />}
      </div>
    </Window>
  );
}

function SignInFirst() {
  const { needAccount } = useShell();
  return <Empty img="/ui/app-10.webp" title="Sign in to see your connections"><span>Friends, requests and your profile appear once you have an account.</span><button className={u.btn} style={{ marginTop: "0.4rem" }} onClick={() => needAccount("friends")}>Sign in or join</button></Empty>;
}

export function LevelPill({ level, name }: { level: number; name: string }) {
  return <span className={cx(u.level, level === 2 ? u.lv2 : level === 1 ? u.lv1 : u.lv0)}>{level === 2 && <Icon name="star" fill />}{name}</span>;
}

function Builders() {
  const { open: go } = useShell();
  const [list, setList] = useState<B[] | null>(null);
  const [sort, setSort] = useState<Sort>("rep");
  const [q, setQ] = useState("");
  useEffect(() => {
    api<{ builders: B[] }>("/api/builders").then((r) => r.ok && setList(r.data.builders));
  }, []);
  const shown = useMemo(() => {
    if (!list) return [];
    let f = list.filter((b) => !q || `${b.name} ${b.headline}`.toLowerCase().includes(q.toLowerCase()));
    if (sort === "l2") f = f.filter((b) => b.level === 2);
    if (sort === "l1") f = f.filter((b) => b.level === 1);
    if (sort === "new") f = [...f].sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
    return f;
  }, [list, sort, q]);
  return (
    <>
      <Head title="Browse Builders" sub="The people behind the projects in the city." />
      <div className={u.scroll}>
        <div className={u.toolbar}>
          <label className={u.search}><Icon name="search" /><input className={u.input} placeholder="Search builders" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <Seg inline value={sort} options={[["rep", "Most reputed"], ["l2", "Level 2"], ["l1", "Level 1"], ["new", "New builders"]]} onChange={setSort} />
        </div>
        {!list ? (
          <div className={cx(u.grid, u.grid2)}>{Array.from({ length: 6 }, (_, i) => <div key={i} className={u.skeleton} />)}</div>
        ) : !shown.length ? (
          <Empty img="/ui/app-16.webp" title={sort === "l2" ? "No Level 2 builders yet" : sort === "l1" ? "No Level 1 builders yet" : "No builders here yet"}>{sort === "l2" ? "Level 2 builders reach 300 reputation with a project at 200+ reputation and 5+ active members." : sort === "l1" ? "Level 1 builders earn 150 reputation from upvotes, hearts, friends and their community." : "Try another search."}</Empty>
        ) : (
          <div className={cx(u.grid, u.grid2)}>
            {shown.map((b, i) => (
              <div key={b.id} className={cx(u.frame, u.rise, u.wheel)} style={{ ["--i" as string]: Math.min(i, 12) }}>
                <div className={u.bcard} role="button" tabIndex={0} onClick={() => go({ kind: "hub", tab: "builders", id: b.id })} onKeyDown={(e) => e.key === "Enter" && go({ kind: "hub", tab: "builders", id: b.id })}>
                  <div className={u.bBanner} style={{ backgroundImage: `url(${b.banner})` }} />
                  <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", paddingRight: "0.75rem" }}>
                    <img className={u.bPic} src={b.avatar} alt="" loading="lazy" />
                    <LevelPill level={b.level} name={b.levelName} />
                  </div>
                  <div className={u.bBody}>
                    <div className={u.nameRow}><span>{b.name}</span>{b.admin && <Verified />}{b.online && <span className={u.online} title="Online" />}</div>
                    <p className={u.desc}>{b.headline || b.bio || (b.projects.length ? `Builds ${b.projects.join(", ")}` : "New to Vibe Tribe")}</p>
                    <div className={u.pcardFoot}>
                      <span><b>{b.rep}</b> rep</span>
                      <span><b>{b.friends}</b> friends</span>
                      <span><Icon name="heart" fill={b.hearted} /><b>{b.hearts}</b></span>
                      {!!b.projects.length && <span className={u.chip} style={{ marginLeft: "auto" }}><Icon name="building" />{b.projects.length}</span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function Builder({ id, friends, onFriends, onBack }: { id: string; friends: Friend[]; onFriends: () => void; onBack: () => void }) {
  const { me, needAccount, toast, open: go } = useShell();
  const [d, setD] = useState<{ builder: B; projects: { slug: string; name: string; tagline: string; logo: string | null; banner: string; rep: number }[]; hearted: boolean; friend: string; me: boolean } | null>(null);
  const load = useCallback(async () => {
    const r = await api<NonNullable<typeof d>>(`/api/builders/${id}`);
    if (r.ok) setD(r.data);
  }, [id]);
  useEffect(() => {
    load();
  }, [load, friends]);
  if (!d) return <><Head title="" onBack={onBack} /><Spinner /></>;
  const b = d.builder;
  async function friend(op: string) {
    if (needAccount("friends")) return;
    const r = await api("/api/community", { action: "friend", userId: id, op });
    if (!r.ok) return toast(r.data.error ?? "Couldn't do that.");
    toast(op === "request" ? "Friend request sent." : op === "accept" ? "You're friends now." : "Done.");
    onFriends();
  }
  return (
    <>
      <Head title={b.name} sub={b.levelName} onBack={onBack} />
      <div className={u.scroll}>
        <div className={u.xBanner} style={{ backgroundImage: `url(${b.banner})` }} />
        <div className={u.xHead}>
          <img className={u.xPic} src={b.avatar} alt="" />
          <div className={u.actions} style={{ paddingTop: "0.8rem" }}>
            {d.me ? (
              <>
                <button className={cx(u.btn, u.btnLight)} onClick={() => go({ kind: "hub", tab: "profile" })}><Icon name="edit" />Edit profile</button>
                <button className={cx(u.btn, u.btnLight)} onClick={signOut}><Icon name="logout" />Sign out</button>
              </>
            ) : (
              <>
                <button className={cx(u.iconBtn)} style={{ width: "2.4rem", height: "2.4rem", color: d.hearted ? "#ff2d55" : undefined, background: d.hearted ? "rgba(255,45,85,.12)" : undefined }}
                  aria-pressed={d.hearted} aria-label={d.hearted ? "Remove heart" : "Heart this profile"} onClick={async () => {
                    if (needAccount("friends")) return;
                    const r = await api<{ hearted: boolean }>(`/api/builders/${id}`, { action: "heart" });
                    if (r.ok) setD({ ...d, hearted: r.data.hearted, builder: { ...b, hearts: b.hearts + (r.data.hearted ? 1 : -1) } });
                  }}><Icon name="heart" fill={d.hearted} /></button>
                {d.friend === "friends" ? (
                  <button className={u.btn} onClick={() => go({ kind: "hub", tab: "friends", dm: id })}><Icon name="message" />Message</button>
                ) : d.friend === "incoming" ? (
                  <button className={u.btn} onClick={() => friend("accept")}><Icon name="check" />Accept request</button>
                ) : d.friend === "sent" ? (
                  <button className={cx(u.btn, u.btnSoft)} onClick={() => friend("decline")}>Requested</button>
                ) : (
                  <button className={u.btn} onClick={() => friend("request")}><Icon name="plus" />Add friend</button>
                )}
              </>
            )}
          </div>
        </div>
        <div className={u.xName}>{b.name}{b.admin && <Verified />}<LevelPill level={b.level} name={b.levelName} /></div>
        {b.headline && <div style={{ fontSize: "1rem", color: "var(--ink2)", marginTop: "0.15rem" }}>{b.headline}</div>}
        {b.bio && <p className={u.prose} style={{ margin: "0.7rem 0" }}>{b.bio}</p>}
        <div className={u.xLine}>
          {b.location && <span><Icon name="pin" />{b.location}</span>}
          <span><Icon name="calendar" />Joined {fmtDate(b.joinedAt, { month: "long", year: "numeric" })}</span>
          {b.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--blue)", textDecoration: "none", display: "inline-flex", gap: "0.3rem", alignItems: "center" }}><Icon name="link" />{l.label}</a>)}
        </div>
        <div className={u.xLine}>
          <span><b>{b.rep}</b> reputation</span><span><b>{b.friends}</b> friends</span><span><b>{b.hearts}</b> hearts</span>
        </div>
        {!!d.projects.length && (
          <>
            <div className={u.groupTitle}>Projects</div>
            <div className={u.grid}>
              {d.projects.map((p, i) => (
                <div key={p.slug} className={cx(u.frame, u.rise)} style={{ ["--i" as string]: i }}>
                  <div className={u.pcard} role="button" tabIndex={0} onClick={() => go({ kind: "browse", slug: p.slug })}>
                    <div className={u.pcardImg} style={{ aspectRatio: "16/7" }}><img src={p.banner} alt="" />{p.logo && <img className={u.pcardLogo} src={p.logo} alt="" />}<span className={u.pcardRep}><Icon name="star" fill />{p.rep}</span></div>
                    <div className={u.pcardBody}><div className={u.nameRow}><span>{p.name}</span></div><p className={u.desc}>{p.tagline}</p></div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {me?.admin && !d.me && <div className={u.mono} style={{ marginTop: "1rem" }}>id {b.id}</div>}
      </div>
    </>
  );
}

function Friends({ list, dm }: { list: Friend[]; dm?: string }) {
  const { me, open: go, pulse, marks } = useShell();
  const [sel, setSel] = useState<string | null>(dm ?? list[0]?.id ?? null);
  useEffect(() => {
    if (dm) setSel(dm);
    else if (!sel && list[0]) setSel(list[0].id);
  }, [dm, list, sel]);
  if (!me) return null;
  const f = list.find((x) => x.id === sel);
  return (
    <>
      <Head title="Friends" sub={list.length ? `${plural(list.length, "friend")} · messages are private to the two of you` : "Add friends from Browse Builders to message them."} />
      {!list.length ? (
        <Empty img="/ui/app-9.webp" title="No friends yet"><button className={u.btn} onClick={() => go({ kind: "hub", tab: "builders" })}>Browse builders</button></Empty>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "17rem 1fr", gap: "1rem", padding: "0 1.75rem 1.5rem" }}>
          <div className={u.group} style={{ overflowY: "auto", marginBottom: 0 }}>
            {list.map((x, i) => {
              const ch = dmChannel(me.id, x.id);
              const unread = (pulse?.latest?.[ch] ?? 0) > (marks[ch] ?? 0);
              return (
                <button key={x.id} className={cx(u.row)} style={{ ["--i" as string]: i, background: sel === x.id ? "rgba(0,0,0,.06)" : undefined, borderRadius: 0 }} onClick={() => setSel(x.id)}>
                  <img src={x.avatar} alt="" style={{ borderRadius: "50%" }} />
                  <div className={u.rowMain}><b>{x.name}</b><small>{x.online ? "Online" : x.headline || "Friend"}</small></div>
                  {unread && sel !== x.id && <span className={u.unread} />}
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", flexDirection: "column", minHeight: 0, background: "#fff", borderRadius: "1rem", boxShadow: "var(--ring)", overflow: "hidden" }}>
            {f && (
              <>
                <div className={u.panelHead} style={{ borderBottom: "1px solid var(--line2)" }}>
                  <div className={u.panelTitle}><img src={f.avatar} alt="" style={{ borderRadius: "50%" }} /><span>{f.name}</span>{f.online && <span className={u.online} />}</div>
                  <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => go({ kind: "hub", tab: "builders", id: f.id })}>Profile</button>
                </div>
                <ChatThread key={f.id} channel={dmChannel(me.id, f.id)} placeholder={`Message ${f.name}`} />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Requests({ list, onChange }: { list: Friend[]; onChange: () => void }) {
  const { toast, open: go } = useShell();
  const act = async (id: string, op: string, msg: string) => {
    const r = await api("/api/community", { action: "friend", userId: id, op });
    if (!r.ok) return toast(r.data.error ?? "Couldn't do that.");
    toast(msg);
    onChange();
  };
  const incoming = list.filter((f) => f.incoming), sent = list.filter((f) => !f.incoming);
  return (
    <>
      <Head title="Friend Requests" sub="People who want to connect with you." />
      <div className={u.scroll} style={{ maxWidth: "46rem" }}>
        <div className={u.groupTitle}>Received</div>
        <div className={u.group}>
          {incoming.map((f) => (
            <div key={f.id} className={u.item}>
              <img src={f.avatar} alt="" />
              <div className="grow" style={{ flex: 1, minWidth: 0 }}><b>{f.name}</b><small>{f.headline || "Wants to be friends"}</small></div>
              <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => go({ kind: "hub", tab: "builders", id: f.id })}>View</button>
              <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => act(f.id, "decline", "Request declined.")}>Decline</button>
              <button className={cx(u.btn, u.btnSm)} onClick={() => act(f.id, "accept", `You and ${f.name} are friends.`)}>Accept</button>
            </div>
          ))}
          {!incoming.length && <div className={u.item} style={{ justifyContent: "center", minHeight: "6rem" }}><span className={u.muted}>No friend requests right now.</span></div>}
        </div>
        {!!sent.length && (
          <>
            <div className={u.groupTitle}>Sent</div>
            <div className={u.group}>
              {sent.map((f) => (
                <div key={f.id} className={u.item}>
                  <img src={f.avatar} alt="" />
                  <div className="grow" style={{ flex: 1 }}><b>{f.name}</b><small>Waiting for them to accept</small></div>
                  <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => act(f.id, "decline", "Request withdrawn.")}>Withdraw</button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

export function AvatarPicker({ value, onChange, upload }: { value: string; onChange: (v: string, preview: string) => void; upload?: boolean }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <div className={u.pickGrid}>
        {Array.from({ length: 16 }, (_, i) => `av-${i + 1}`).map((k) => (
          <button type="button" key={k} className={cx(u.pick, value === k && u.pickOn)} onClick={() => onChange(k, `/ui/${k}.webp`)} aria-label={`Picture ${k.slice(3)}`}><img src={`/ui/${k}.webp`} alt="" /></button>
        ))}
        {upload !== false && (
          <label className={u.upload} title="Upload your own">
            <Icon name="plus" />
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setErr(null);
              try { const v = await readFile(f); onChange(v, v); } catch (x) { setErr((x as Error).message); }
            }} />
          </label>
        )}
      </div>
      {err && <p className={u.error}>{err}</p>}
    </>
  );
}

/** v18: sign out from anywhere in the hub (a judge also leaves the judges' city) */
async function signOut() {
  await api("/api/auth/logout", {});
  window.location.href = "/";
}

function YourProfile() {
  const { me, refresh, toast, open: go } = useShell();
  const [f, setF] = useState(() => ({ name: me?.name ?? "", headline: me?.headline ?? "", bio: me?.bio ?? "", location: me?.location ?? "", links: me?.links?.length ? me.links : [{ label: "", url: "" }] }));
  const [avatar, setAvatar] = useState<{ v: string; p: string } | null>(null);
  const [banner, setBanner] = useState<{ v: string; p: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!me) return null;
  return (
    <>
      <Head title="Your Profile" sub="What other builders see. Make it yours." right={<div className={u.actions}><button className={cx(u.btn, u.btnLight)} onClick={() => go({ kind: "hub", tab: "builders", id: me.id })}><Icon name="eye" />View</button><button className={cx(u.btn, u.btnLight)} onClick={signOut}><Icon name="logout" />Sign out</button></div>} />
      <div className={u.scroll} style={{ maxWidth: "52rem" }}>
        <div className={u.xBanner} style={{ backgroundImage: `url(${banner?.p ?? me.banner})` }} />
        <img className={u.xPic} src={avatar?.p ?? me.avatar} alt="" />
        <div className={u.xName}>{f.name || me.name}<LevelPill level={me.level} name={me.levelName} /></div>
        <div className={u.groupTitle}>Picture</div>
        <AvatarPicker value={avatar?.v ?? me.avatarRef} onChange={(v, p) => setAvatar({ v, p })} />
        <div className={u.groupTitle}>Banner</div>
        <div className={u.bannerPicks} style={{ gridTemplateColumns: "repeat(7, 1fr)" }}>
          {Array.from({ length: 6 }, (_, i) => `banner-${i + 1}`).map((k) => (
            <button key={k} className={u.bannerPick} style={{ backgroundImage: `url(/ui/${k}.webp)`, outlineColor: (banner?.v ?? me.bannerRef) === k ? "var(--mint)" : undefined }} onClick={() => setBanner({ v: k, p: `/ui/${k}.webp` })} aria-label={k} />
          ))}
          <label className={u.upload} style={{ borderRadius: "0.6rem", aspectRatio: "auto", height: "3.2rem" }}>
            <Icon name="plus" />
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
              const x = e.target.files?.[0];
              if (!x) return;
              try { const v = await readFile(x); setBanner({ v, p: v }); } catch (y) { setErr((y as Error).message); }
            }} />
          </label>
        </div>
        <div className={u.groupTitle}>About you</div>
        <label className={u.field}>Name<input className={u.input} value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className={u.field}>Headline <small>e.g. Founder at Acme · Product designer</small><input className={u.input} value={f.headline} maxLength={80} onChange={(e) => setF({ ...f, headline: e.target.value })} /></label>
        <label className={u.field}>Bio<textarea className={u.input} value={f.bio} maxLength={280} onChange={(e) => setF({ ...f, bio: e.target.value })} /></label>
        <label className={u.field}>Location<input className={u.input} value={f.location} maxLength={60} onChange={(e) => setF({ ...f, location: e.target.value })} /></label>
        <div className={u.groupTitle}>Links</div>
        {f.links.map((l, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "10rem 1fr auto", gap: "0.5rem", marginBottom: "0.5rem" }}>
            <input className={u.input} placeholder="Label" value={l.label} maxLength={40} onChange={(e) => setF({ ...f, links: f.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
            <input className={u.input} placeholder="https://" value={l.url} onChange={(e) => setF({ ...f, links: f.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
            <button className={u.iconBtn} style={{ height: "2.75rem", width: "2.75rem" }} onClick={() => setF({ ...f, links: f.links.filter((_, j) => j !== i) })} aria-label="Remove link"><Icon name="trash" /></button>
          </div>
        ))}
        {f.links.length < 5 && <button className={cx(u.btn, u.btnSoft, u.btnSm)} onClick={() => setF({ ...f, links: [...f.links, { label: "", url: "" }] })}><Icon name="plus" />Add link</button>}
        <div style={{ display: "flex", gap: "0.8rem", alignItems: "center", marginTop: "1.6rem" }}>
          <button className={cx(u.btn, u.btnLg)} disabled={busy} onClick={async () => {
            setBusy(true);
            setErr(null);
            const r = await api("/api/me", { ...f, links: f.links.filter((l) => l.label.trim() && l.url.trim()), ...(avatar && { avatar: avatar.v }), ...(banner && { banner: banner.v }) });
            setBusy(false);
            if (!r.ok) return setErr(r.data.error ?? "Couldn't save.");
            toast("Profile saved.");
            setAvatar(null);
            setBanner(null);
            refresh();
          }}>{busy ? <><span className={u.spin} />Saving…</> : "Save profile"}</button>
          {err && <span className={u.error}>{err}</span>}
        </div>
      </div>
    </>
  );
}

function Reputation() {
  const { me, rules } = useShell();
  if (!me) return null;
  const projRep = (me.owned ?? []).reduce((a, p) => a + (p.stats?.rep ?? 100), 0);
  const parts = [
    { label: "Starting score", v: 50 },
    { label: `${plural(me.friends, "friend")} × 5`, v: me.friends * 5 },
    { label: `${plural(me.hearts, "heart")} × 4`, v: me.hearts * 4 },
    { label: `25% of your projects' reputation (${projRep})`, v: Math.round(projRep * 0.25) },
  ];
  const next = me.level === 0 ? { name: "Level 1", need: "earn 150 reputation from upvotes, hearts, friends and your community", at: 150 } : me.level === 1 ? { name: "Level 2", need: "reach 300 reputation with a project at 200+ reputation and 5+ members active this week", at: 300 } : null;
  return (
    <>
      <Head title="Reputation Score" sub="Earned from your friends, hearts on your profile and the projects you run." />
      <div className={u.scroll}>
        <div className={u.cols} style={{ marginTop: 0 }}>
          <div>
            <div className={u.box}>
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                <img src="/ui/app-13.webp" alt="" style={{ width: "4.5rem", height: "4.5rem" }} />
                <div><div className={u.bigScore}>{me.rep}</div><LevelPill level={me.level} name={me.levelName} /></div>
              </div>
              <div className={u.bar} style={{ margin: "1.2rem 0 0.4rem" }}><i style={{ width: `${Math.min(100, (me.rep / (next?.at ?? 1000)) * 100)}%` }} /></div>
              <div className={u.mono}>{next ? `${me.rep} / ${next.at} toward ${next.name}` : "Top level reached"}</div>
              {next && <p className={u.muted} style={{ fontSize: "0.9rem", margin: "0.8rem 0 0" }}>To reach {next.name}: {next.need}.</p>}
            </div>
            <div className={u.group}>
              {parts.map((x) => <div key={x.label} className={u.item}><span style={{ flex: 1 }}>{x.label}</span><b>+{x.v}</b></div>)}
              <div className={u.item}><b style={{ flex: 1 }}>Total (capped at 1000)</b><b>{me.rep}</b></div>
            </div>
            {!!me.owned.length && (
              <>
                <div className={u.groupTitle}>Your projects</div>
                <div className={u.group}>
                  {me.owned.map((p) => <div key={p.slug} className={u.item}><img src={p.logo ?? "/ui/app-3.webp"} alt="" style={{ borderRadius: "0.6rem" }} /><b style={{ flex: 1 }}>{p.name}</b><span className={u.muted}>{p.stats?.active ?? 0} active ·</span><b>{p.stats?.rep ?? 100}</b></div>)}
                </div>
              </>
            )}
          </div>
          <div>
            {rules && (
              <>
                <div className={u.box}><h3>Builder reputation</h3>{rules.builder.map((r) => <div key={r.label} className={u.item} style={{ minHeight: "2.3rem", padding: "0.3rem 0" }}><span style={{ flex: 1 }}>{r.label}</span><b>{r.value}</b></div>)}</div>
                <div className={u.box}><h3>Project reputation</h3>{rules.project.map((r) => <div key={r.label} className={u.item} style={{ minHeight: "2.3rem", padding: "0.3rem 0" }}><span style={{ flex: 1 }}>{r.label}</span><b>{r.value}</b></div>)}</div>
                <div className={u.box}><h3>Levels</h3>
                  <div className={u.item} style={{ padding: "0.4rem 0" }}><LevelPill level={2} name="Level 2" /><small style={{ flex: 1 }}>300+ reputation and a project with 200+ reputation and 5+ active members</small></div>
                  <div className={u.item} style={{ padding: "0.4rem 0" }}><LevelPill level={1} name="Level 1" /><small style={{ flex: 1 }}>150+ reputation, earned from upvotes, hearts, friends and community</small></div>
                  <div className={u.item} style={{ padding: "0.4rem 0" }}><LevelPill level={0} name="New builder" /><small style={{ flex: 1 }}>Everyone starts here</small></div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
