"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Shell from "./Shell";
import s from "./member.module.css";

async function post(url: string, body?: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

const ROUTES = [
  ["MCP", "Connect Claude Code, Gemini CLI or Codex and let your agent build the room."],
  ["API", "PUT your profile and art with an API key."],
  ["PDF", "Download the brief with the template, rules and questions."],
  ["Upload", "Upload a transparent PNG right here on the site."],
];

/** /join: 1 membership (simulated), 2 list your room ($10, test mode), 3 the four routes, then the dashboard. */
export default function JoinFlow({ signedIn }: { signedIn: { name: string; email: string } | null }) {
  const router = useRouter();
  const [step, setStep] = useState(signedIn ? 2 : 1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<React.ReactNode>(null);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await post("/api/auth/join", { name, email });
    setBusy(false);
    if (r.ok) return setStep(2);
    setErr(r.status === 409 ? <>That email already has an account. <Link href="/login">Sign in with your access code</Link>.</> : r.data.error ?? "Something went wrong.");
  }

  async function pay() {
    setBusy(true);
    setErr(null);
    const r = await post("/api/pay");
    setBusy(false);
    if (r.ok) setStep(3);
    else setErr(r.data.error ?? "Something went wrong.");
  }

  return (
    <Shell narrow>
      <div className={s.steps} aria-label={`Step ${step} of 3`}>
        {[1, 2, 3].map((i) => <span key={i} className={i <= step ? s.on : undefined} />)}
      </div>

      {step === 1 && (
        <form onSubmit={join}>
          <h1 className={s.h1}>Join the tribe</h1>
          <p className={s.lead}>Become a DollarVibeClub member and get a room in the city. Membership is simulated for this demo.</p>
          <label className={s.field}>
            Your name or brand
            <input className={s.input} value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" autoFocus />
          </label>
          <label className={s.field}>
            Email
            <input className={s.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} autoComplete="email" />
          </label>
          <div className={s.row}>
            <button className={s.btn} disabled={busy}>{busy ? "Joining…" : "Continue"}</button>
            <Link className={s.ghost} href="/login">I have an access code</Link>
          </div>
          {err && <p className={s.error}>{err}</p>}
        </form>
      )}

      {step === 2 && (
        <div>
          <h1 className={s.h1}>List your room</h1>
          <p className={s.lead}>
            {signedIn ? `Welcome back, ${signedIn.name}. ` : ""}A one-time listing gives you a plot next to the Tribe Center, an API key and a private draft only you
            and the admins can see.
          </p>
          <div className={s.route} style={{ marginBottom: 16 }}>
            <b style={{ justifyContent: "space-between" }}>
              <span>Room listing, one-time</span>
              <span>$10</span>
            </b>
            <small>Test mode: no card is collected and nothing is charged.</small>
          </div>
          <button className={s.green} onClick={pay} disabled={busy} style={{ width: "100%" }}>
            {busy ? "Listing…" : "List my room — $10 (test mode)"}
          </button>
          {err && <p className={s.error}>{err}</p>}
        </div>
      )}

      {step === 3 && (
        <div>
          <h1 className={s.h1}>You&apos;re in</h1>
          <p className={s.lead}>Build your room any of four ways. Each one fills the same private draft, and you submit it for review when it looks right.</p>
          <div className={s.routes} style={{ marginBottom: 20 }}>
            {ROUTES.map(([t, d]) => (
              <div key={t} className={s.route}>
                <b>{t}</b>
                <small>{d}</small>
              </div>
            ))}
          </div>
          <button className={s.btn} onClick={() => router.push("/dashboard")} style={{ width: "100%" }}>
            Open my dashboard
          </button>
        </div>
      )}
    </Shell>
  );
}
