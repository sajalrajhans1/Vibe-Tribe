"use client";
// v18.10: every Sign out button: light red, and it asks first ("Are you sure?") with a red Sign out and a Cancel.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import so from "./signout.module.css";

export default function SignOut({ className, children }: { className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !busy && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, busy]);

  async function go() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/";
  }

  return (
    <>
      <button type="button" className={`${className ?? ""} ${so.btn}`} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open &&
        createPortal(
          <div className={so.backdrop} onClick={() => !busy && setOpen(false)}>
            <div className={so.box} role="alertdialog" aria-modal="true" aria-labelledby="so-title" onClick={(e) => e.stopPropagation()}>
              <span className={so.icon} aria-hidden>
                <svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" /></svg>
              </span>
              <h2 id="so-title">Are you sure you want to sign out?</h2>
              <p>You can sign back in any time with your email and password.</p>
              <div className={so.actions}>
                <button type="button" className={so.cancel} onClick={() => setOpen(false)} disabled={busy} autoFocus>
                  Cancel
                </button>
                <button type="button" className={so.confirm} onClick={go} disabled={busy}>
                  {busy ? "Signing out…" : "Sign out"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
