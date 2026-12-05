"use client";
import Link from "next/link";
import { useState } from "react";
import Shell from "@/components/member/Shell";
import s from "@/components/member/member.module.css";

/** Sign in with an email and an access code (member or admin). */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/auth/code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, code }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setErr(data.error ?? "Something went wrong.");
    window.location.href = data.user?.role === "admin" ? "/admin" : "/dashboard";
  }

  return (
    <Shell narrow>
      <form onSubmit={submit}>
        <h1 className={s.h1}>Sign in</h1>
        <p className={s.lead}>Use the access code you were given. New here? <Link href="/join">Join the tribe</Link> instead.</p>
        <label className={s.field}>
          Email
          <input className={s.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoFocus />
        </label>
        <label className={s.field}>
          Access code
          <input className={s.input} value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="one-time-code" />
        </label>
        <button className={s.btn} disabled={busy} style={{ width: "100%" }}>{busy ? "Signing in…" : "Sign in"}</button>
        {err && <p className={s.error}>{err}</p>}
      </form>
    </Shell>
  );
}
