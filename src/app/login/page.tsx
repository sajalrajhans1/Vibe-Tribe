"use client";
// v16: sign in / create an account on one 50/50 screen: a calm city picture on the left, a short onboarding on the
// right (account → picture and headline → add your project or skip), or enter the city as a guest.
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/components/community/client";
import { Icon, Seg, cx, u } from "@/components/shell/kit";
import { AvatarPicker } from "@/components/shell/Hub";
import s from "./login.module.css";

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}

function Login() {
  const router = useRouter();
  const qs = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">(qs.get("mode") === "signup" ? "signup" : "signin");
  const [how, setHow] = useState<"password" | "admin">("password");
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [avatar, setAvatar] = useState<{ v: string; p: string }>({ v: "av-1", p: "/ui/av-1.webp" });
  const [headline, setHeadline] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // v16.3: the email check: the address the code went to, the typed code, and (local dev without email) the code itself
  const [verify, setVerify] = useState<{ email: string; dev?: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [note, setNote] = useState<string | null>(null);
  // v18: judges sign in with the judge password and land in their own city
  const [judge, setJudge] = useState(false);
  const [jpw, setJpw] = useState("");
  useEffect(() => setErr(null), [mode, how, step, verify, judge]);
  // v16.2: arriving from the city, the veil it left behind fades away as this screen comes in
  useEffect(() => {
    document.getElementById("vt-veil")?.remove();
    sessionStorage.removeItem("vt-from-city");
  }, []);
  const [leaving, setLeaving] = useState(false);
  const toCity = (e?: React.MouseEvent) => {
    e?.preventDefault();
    setLeaving(true);
    setTimeout(() => (window.location.href = "/city"), 380);
  };

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = how === "password" ? await api<{ user: { role: string } }>("/api/auth/password", { email, password: pw }) : await api<{ user: { role: string } }>("/api/auth/admin", { email, password: code });
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Something went wrong.");
    const d = r.data as { verify?: boolean; email?: string; devCode?: string };
    if (d.verify) return setVerify({ email: d.email ?? email, dev: d.devCode });
    // v18: an admin code opens the back office; everyone else goes to the city
    window.location.href = (r.data as { user?: { role?: string } }).user?.role === "admin" ? "/admin" : "/city";
  }
  async function judgeIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/auth/judge", { password: jpw });
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Something went wrong.");
    window.location.href = "/city";
  }
  async function createAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/auth/join", { name, email, password: pw });
    setBusy(false);
    if (!r.ok) return setErr(r.status === 409 ? "That email already has an account. Sign in instead." : r.data.error ?? "Something went wrong.");
    const d = r.data as { email?: string; devCode?: string };
    setVerify({ email: d.email ?? email, dev: d.devCode });
  }
  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/auth/verify", { code: otp });
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Something went wrong.");
    setVerify(null);
    setOtp("");
    if (mode === "signup") setStep(2);
    else window.location.href = "/city";
  }
  async function resend() {
    setNote(null);
    const r = await api("/api/auth/verify", { resend: true });
    if (!r.ok) return setErr(r.data.error ?? "Something went wrong.");
    const d = r.data as { devCode?: string };
    setVerify((v) => (v ? { ...v, dev: d.devCode ?? v.dev } : v));
    setNote("A new code is on its way.");
  }
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/me", { avatar: avatar.v, headline });
    setBusy(false);
    if (!r.ok) return setErr(r.data.error ?? "Couldn't save that.");
    setStep(3);
  }

  return (
    <div className={cx(u.root, s.page, leaving && s.leaving)}>
      <div className={s.art}>
        <div className={cx(u.dark, s.brand)}><img src="/ui/app-1.webp" alt="" />Vibe Tribe</div>
        <div className={s.artText}>
          <h2>A living city of real companies.</h2>
          <p>Put your company&apos;s building on the map, meet the teams behind the others and grow a community around your work.</p>
        </div>
      </div>
      <div className={s.side}>
        <div className={s.form}>
          {judge ? (
            <form key="judge" className={s.step} onSubmit={judgeIn}>
              <h1 className={s.h1}>Judge sign in</h1>
              <p className={s.lead}>Welcome! Enter the judge password to explore the city as a member.</p>
              <label className={u.field}>Judge password<span className={s.withIcon}><Icon name="star" /><input className={u.input} type="password" required autoFocus autoComplete="current-password" placeholder="Enter the judge password" value={jpw} onChange={(e) => setJpw(e.target.value)} /></span></label>
              <button className={cx(u.btn, u.btnLg, u.wide)} disabled={busy || !jpw}>{busy ? <><span className={u.spin} />Signing in…</> : "Sign in as judge"}</button>
              {err && <p className={u.error}>{err}</p>}
              <p className={s.foot}><button type="button" className={s.link} onClick={() => setJudge(false)}>Back to sign in</button></p>
            </form>
          ) : verify ? (
            <form key="verify" className={s.step} onSubmit={confirm}>
              {mode === "signup" && <div className={s.dots} aria-label="Step 1 of 3">{[1, 2, 3].map((i) => <i key={i} className={i <= 1 ? s.on : undefined} />)}</div>}
              <h1 className={s.h1}>Check your email</h1>
              <p className={s.lead}>We sent a 6-digit code to <b>{verify.email}</b>. Type it here to confirm it&apos;s you.</p>
              <label className={u.field}>Code<input className={cx(u.input, s.otp)} required inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={7} placeholder="000000"
                value={otp} onChange={(e) => setOtp(e.target.value.replace(/[^\d ]/g, ""))} /></label>
              {verify.dev && <p className={s.devCode}>Our email didn&apos;t go out, so here&apos;s your code: <b>{verify.dev}</b></p>}
              <button className={cx(u.btn, u.btnLg, u.wide)} disabled={busy || otp.replace(/\D/g, "").length < 6}>{busy ? <><span className={u.spin} />Checking…</> : "Confirm email"}</button>
              {err && <p className={u.error}>{err}</p>}
              {note && !err && <p className={u.muted} style={{ marginTop: "0.8rem", textAlign: "center" }}>{note}</p>}
              <p className={s.foot}>No email? Check spam, or <button type="button" className={s.link} onClick={resend}>send a new code</button>. Wrong address? <button type="button" className={s.link} onClick={() => { setVerify(null); setMode("signup"); setStep(1); }}>Start again</button></p>
            </form>
          ) : mode === "signin" ? (
            <form key="in" className={s.step} onSubmit={signIn}>
              <h1 className={s.h1}>Welcome back</h1>
              <p className={s.lead}>Sign in to your Vibe Tribe account.</p>
              <div style={{ marginBottom: "1.2rem" }}><Seg value={how} options={[["password", "Members"], ["admin", "Admin"]]} onChange={setHow} /></div>
              <label className={u.field}>{how === "admin" ? "Admin email" : "Email"}<span className={s.withIcon}><Icon name="mail" /><input className={u.input} type="email" required autoComplete={how === "admin" ? "username" : "email"} autoFocus placeholder={how === "admin" ? "Admin email" : "you@example.com"} value={email} onChange={(e) => setEmail(e.target.value)} /></span></label>
              {how === "password" ? (
                <label className={u.field}>Password<span className={s.withIcon}><Icon name="lock" /><input className={u.input} type="password" required autoComplete="current-password" placeholder="Your password" value={pw} onChange={(e) => setPw(e.target.value)} /></span></label>
              ) : (
                <label className={u.field}>Admin password <small>opens the back office</small><span className={s.withIcon}><Icon name="shield" /><input className={u.input} type="password" required autoComplete="current-password" placeholder="Admin password" value={code} onChange={(e) => setCode(e.target.value)} /></span></label>
              )}
              <button className={cx(u.btn, u.btnLg, u.wide)} disabled={busy}>{busy ? <><span className={u.spin} />Signing in…</> : how === "admin" ? "Open the back office" : "Sign in"}</button>
              {err && <p className={u.error}>{err}</p>}
              <div className={s.or}>or</div>
              <Link className={cx(u.btn, u.btnLight, u.btnLg, u.wide)} href="/city" onClick={toCity}>Enter as guest</Link>
              <button type="button" className={cx(u.btn, u.btnLight, u.btnLg, u.wide, s.judgeBtn)} onClick={() => setJudge(true)}><Icon name="star" />Judge sign in</button>
              <p className={s.foot}>New here? <button type="button" className={s.link} onClick={() => { setMode("signup"); setStep(1); }}>Create an account</button></p>
            </form>
          ) : (
            <>
              <div className={s.dots} aria-label={`Step ${step} of 3`}>{[1, 2, 3].map((i) => <i key={i} className={i <= step ? s.on : undefined} />)}</div>
              {step === 1 && (
                <form key="s1" className={s.step} onSubmit={createAccount}>
                  <h1 className={s.h1}>Join Vibe Tribe</h1>
                  <p className={s.lead}>A free account lets you chat, join project communities and meet other builders.</p>
                  <label className={u.field}>Your name<span className={s.withIcon}><Icon name="user" /><input className={u.input} required maxLength={60} autoComplete="name" autoFocus placeholder="Jane Doe" value={name} onChange={(e) => setName(e.target.value)} /></span></label>
                  <label className={u.field}>Email <small>we&apos;ll send you a code</small><span className={s.withIcon}><Icon name="mail" /><input className={u.input} type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></span></label>
                  <label className={u.field}>Password <small>at least 8 characters</small><span className={s.withIcon}><Icon name="lock" /><input className={u.input} type="password" required minLength={8} autoComplete="new-password" placeholder="Pick a password" value={pw} onChange={(e) => setPw(e.target.value)} /></span></label>
                  <button className={cx(u.btn, u.btnLg, u.wide)} disabled={busy}>{busy ? <><span className={u.spin} />Creating…</> : "Continue"}</button>
                  {err && <p className={u.error}>{err}</p>}
                  <div className={s.or}>or</div>
                  <Link className={cx(u.btn, u.btnLight, u.btnLg, u.wide)} href="/city" onClick={toCity}>Enter as guest</Link>
              <button type="button" className={cx(u.btn, u.btnLight, u.btnLg, u.wide, s.judgeBtn)} onClick={() => setJudge(true)}><Icon name="star" />Judge sign in</button>
                  <p className={s.foot}>Have an account? <button type="button" className={s.link} onClick={() => setMode("signin")}>Sign in</button></p>
                </form>
              )}
              {step === 2 && (
                <form key="s2" className={s.step} onSubmit={saveProfile}>
                  <h1 className={s.h1}>Pick your picture</h1>
                  <p className={s.lead}>Choose one of ours or upload your own. You can change it any time.</p>
                  <div className={s.preview}><img key={avatar.p} src={avatar.p} alt="" /><div><b>{name}</b><div className={u.muted} style={{ fontSize: "0.88rem" }}>{headline || "Your headline"}</div></div></div>
                  <AvatarPicker value={avatar.v} onChange={(v, p) => setAvatar({ v, p })} />
                  <label className={u.field} style={{ marginTop: "1.2rem" }}>Headline <small>optional</small><span className={s.withIcon}><Icon name="sparkle" /><input className={u.input} maxLength={80} placeholder="Founder at Acme" value={headline} onChange={(e) => setHeadline(e.target.value)} /></span></label>
                  <button className={cx(u.btn, u.btnLg, u.wide)} disabled={busy}>{busy ? <><span className={u.spin} />Saving…</> : "Continue"}</button>
                  {err && <p className={u.error}>{err}</p>}
                </form>
              )}
              {step === 3 && (
                <div key="s3" className={s.step}>
                  <h1 className={s.h1}>Add your project?</h1>
                  <p className={s.lead}>List your company to get a building in the city, a public page and its own community.</p>
                  <button className={s.choice} onClick={() => router.push("/join")}>
                    <img src="/ui/app-11.webp" alt="" /><span style={{ flex: 1 }}><b>Add my project</b><small>One-time $10 listing (test mode), then build it with your AI agent, the API or an upload.</small></span><Icon name="chevron" className={u.muted} />
                  </button>
                  <button className={s.choice} onClick={() => (window.location.href = "/city")}>
                    <img src="/ui/app-15.webp" alt="" /><span style={{ flex: 1 }}><b>Skip for now</b><small>Explore the city, join communities and add a project later.</small></span><Icon name="chevron" className={u.muted} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
