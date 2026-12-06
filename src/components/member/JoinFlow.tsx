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
  const [receipt, setReceipt] = useState<{ id: string; amount: number; currency: string; method: string; at: string } | null>(null);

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
    // a short "processing" beat, like a real checkout, so the step reads as a payment
    const [r] = await Promise.all([post("/api/pay"), new Promise((ok) => setTimeout(ok, 1100))]);
    setBusy(false);
    if (r.ok) {
      setReceipt(r.data.receipt ?? null);
      setStep(3);
    } else setErr(r.data.error ?? "Something went wrong.");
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
          <div className={s.checkout}>
            <div className={s.testBadge}>Test mode · simulated payment</div>
            <div className={s.line}><span>Room listing, one-time</span><span>$10.00</span></div>
            <div className={s.line}><span>Plot, API key, private draft and review</span><span>Included</span></div>
            <div className={`${s.line} ${s.total}`}><span>Total due today</span><span>$10.00 USD</span></div>
            <div className={s.method}>
              <span className={s.cardChip} aria-hidden>VISA</span>
              <span><b>Test card •••• 4242</b><small>Simulated for this demo. No card details are collected and nothing is charged.</small></span>
            </div>
          </div>
          <button className={s.green} onClick={pay} disabled={busy} style={{ width: "100%" }}>
            {busy ? <><span className={s.spinner} aria-hidden /> Processing payment…</> : "Pay $10.00"}
          </button>
          {err && <p className={s.error}>{err}</p>}
        </div>
      )}

      {step === 3 && (
        <div>
          <h1 className={s.h1}>You&apos;re in</h1>
          {receipt && (
            <div className={s.receipt}>
              <div className={s.line}><span><span className={s.tickOn}>✓</span> Payment received</span><span>${(receipt.amount / 100).toFixed(2)} {receipt.currency}</span></div>
              <small>Receipt <code>{receipt.id}</code> · {receipt.method} · {new Date(receipt.at).toUTCString().slice(5, 16)} · simulated, nothing was charged</small>
            </div>
          )}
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
