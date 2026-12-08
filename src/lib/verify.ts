// v16.3: real emails only. At sign-up the address must be able to receive mail (its domain has mail servers, and it is
// not a throwaway inbox), and the account only becomes active once its owner types the 6-digit code we email them.
// Until then the account acts like a guest (lib/auth currentUser returns null for it).
//
// Sending: Resend's HTTP API when RESEND_API_KEY is set (from MAIL_FROM, e.g. "Vibe Tribe <hello@yourdomain.com>").
// In local development (or a local production build with VT_LOCAL_MAIL=1) without a key the code is printed to the server log and shown on the sign-up screen instead.
// v18.5: when mail can't go out (no key, or the provider refuses) the code is shown on the sign-up screen instead.
import { createHash, randomInt, timingSafeEqual } from "crypto";
import { promises as dns } from "dns";
import { saveUser, type User } from "./auth";

const TTL = 15 * 60_000; // a code lasts 15 minutes
const GAP = 30_000; // at most one email every 30 seconds
const TRIES = 5; // wrong guesses before a new code is needed

// the throwaway inboxes people reach for most (a small list; the emailed code is the real check)
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "grr.la", "10minutemail.com", "10minutemail.net",
  "tempmail.com", "temp-mail.org", "temp-mail.io", "tempmail.net", "tempail.com", "yopmail.com", "yopmail.net", "trashmail.com",
  "getnada.com", "nada.email", "dispostable.com", "throwawaymail.com", "maildrop.cc", "fakeinbox.com", "mintemail.com",
  "emailondeck.com", "moakt.com", "mohmal.com", "mailnesia.com", "mailcatch.com", "spamgourmet.com", "burnermail.io",
  "tempr.email", "discard.email", "mail.tm", "emailfake.com", "inboxkitten.com", "minuteinbox.com", "tmpmail.org",
]);

/** Why an address can't be used to sign up, or null when it looks deliverable. */
export async function emailProblem(email: string): Promise<string | null> {
  const domain = email.split("@")[1]?.trim().toLowerCase() ?? "";
  if (!domain.includes(".")) return "Enter a valid email.";
  if (/\.(test|example|invalid|localhost|local)$/.test(domain) || /^example\.(com|net|org)$/.test(domain)) return "Use a real email address you can open.";
  if (DISPOSABLE.has(domain)) return "Please use a permanent email address, not a throwaway one.";
  const noMail = "That email's domain can't receive mail. Check it for typos.";
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, no) => setTimeout(() => no(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), 4000)),
    ]);
    // a "null MX" (RFC 7505: exchange ".") means the domain says it takes no mail
    if (!mx.some((m) => m.exchange && m.exchange !== ".")) return noMail;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "NXDOMAIN") return noMail;
    // our own DNS having a bad moment is not the person's fault: the emailed code still proves the address
  }
  return null;
}

const hashCode = (uid: string, code: string) => createHash("sha256").update(`${uid}:${code}`).digest("hex");

type Sent = { ok: true; devCode?: string } | { ok: false; error: string; status: number };

/** Emails a fresh 6-digit code (replacing any earlier one). */
export async function sendVerification(u: User): Promise<Sent> {
  const now = Date.now();
  if (u.verify && now - u.verify.sentAt < GAP) return { ok: false, error: "We just sent you a code. Give it a few seconds before asking for another.", status: 429 };
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const d = await deliver(u.email, code);
  if (!d.ok) return d;
  u.verify = { hash: hashCode(u.id, code), expires: now + TTL, tries: 0, sentAt: now };
  await saveUser(u);
  return { ok: true, ...(d.dev && { devCode: code }) };
}

/** Checks a typed code; on success the account is verified. Returns an error message, or null. */
export async function checkVerification(u: User, code: string): Promise<string | null> {
  const v = u.verify;
  if (!v) return "Send yourself a new code first.";
  if (Date.now() > v.expires) return "That code has expired. Send a new one.";
  if (v.tries >= TRIES) return "Too many tries. Send a new code.";
  const got = Buffer.from(hashCode(u.id, code.replace(/\D/g, ""))), want = Buffer.from(v.hash);
  if (got.length !== want.length || !timingSafeEqual(got, want)) {
    v.tries++;
    await saveUser(u);
    const left = TRIES - v.tries;
    return left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many tries. Send a new code.";
  }
  u.emailVerified = true;
  delete u.verify;
  await saveUser(u);
  return null;
}

async function deliver(to: string, code: string): Promise<{ ok: true; dev: boolean } | { ok: false; error: string; status: number }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // (VT_LOCAL_MAIL=1: a production build run on this computer for testing, never set on the live server)
    if (process.env.NODE_ENV !== "production" || process.env.VT_LOCAL_MAIL === "1") {
      console.log(`[verify] (dev, no RESEND_API_KEY) code for ${to}: ${code}`);
      return { ok: true, dev: true };
    }
    // v18.5: never lock new people out because our mail isn't set up: show the code on screen instead
    console.error(`[verify] RESEND_API_KEY is not set: showing the code on screen for ${to}.`);
    return { ok: true, dev: true };
  }
  const from = process.env.MAIL_FROM || "Vibe Tribe <onboarding@resend.dev>";
  const text = `Your Vibe Tribe code is ${code}\n\nType it on the sign-up screen to finish creating your account. It works for 15 minutes.\n\nIf you didn't ask for this, you can ignore this email.`;
  const html =
    `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:420px;margin:0 auto;padding:32px 24px;color:#1d1d1f">` +
    `<p style="font-size:15px;margin:0 0 16px">Your Vibe Tribe code is</p>` +
    `<p style="font-size:34px;font-weight:800;letter-spacing:8px;margin:0 0 20px">${code}</p>` +
    `<p style="font-size:14px;color:#6e6e73;margin:0">Type it on the sign-up screen to finish creating your account. It works for 15 minutes. If you didn't ask for this, you can ignore this email.</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject: `${code} is your Vibe Tribe code`, text, html }),
  }).catch(() => null);
  if (!r || !r.ok) {
    // v18.5: a refused send (for example Resend's test sender, which only mails its own account) used to stop every
    // sign-up; the code goes on screen instead so nobody is stuck
    console.error("[verify] sending failed, showing the code on screen", r?.status, r ? await r.text().catch(() => "") : "");
    return { ok: true, dev: true };
  }
  return { ok: true, dev: false };
}
