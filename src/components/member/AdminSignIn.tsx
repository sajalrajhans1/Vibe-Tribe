"use client";
// v18: the back office's own sign-in: an email and the admin access code, then the dashboard opens right here.
import { useState } from "react";
import b from "./backoffice.module.css";

export default function AdminSignIn({ signedInAs, sandbox = false }: { signedInAs: string | null; sandbox?: boolean }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/auth/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: code, stay: true }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error ?? "Something went wrong.");
    window.location.reload();
  }

  return (
    <div className={b.gate}>
      <div className={b.gateArt}>
        <div className={b.gateArtText}>
          <b>Run the city from one place.</b>
          <span>Review new projects, watch the numbers and look after the people building here.</span>
          <div className={b.gateChips}><i>Review queue</i><i>Live stats</i><i>People</i><i>Chat</i><i>Meetings</i></div>
        </div>
      </div>
      <div className={b.gateSide}>
      <form className={b.gateCard} onSubmit={go}>
        <div className={b.logo}><img src="/ui/app-1.webp" alt="" /><div><b>Vibe Tribe</b><small>BACK OFFICE</small></div></div>
        <h1>Sign in to the back office</h1>
        <p>{signedInAs ? `You're signed in as ${signedInAs}, which isn't an admin account. ` : ""}Use the shared admin email and password.</p>
        {sandbox && <p className={b.note}>You&apos;re in the judges&apos; city, so you&apos;ll review the projects added from the Judge account.</p>}
        <label>Admin email<input type="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Admin password<input type="password" required autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <button disabled={busy}>{busy ? "Signing in…" : "Open the back office"}</button>
        {err && <p className={b.err}>{err}</p>}
        <a href="/city">Back to the city</a>
      </form>
      </div>
    </div>
  );
}
