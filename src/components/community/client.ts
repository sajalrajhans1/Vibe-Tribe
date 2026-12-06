// v15: shared client types and helpers for the community panels.
export type Person = { id: string; name: string; avatar: string; headline?: string; online: boolean; admin: boolean; bio: string };
export type Me = Person & { email: string; listed: boolean };
export type Clan = {
  slug: string; name: string; tagline: string; category: string; logo: string | null; accent: string;
  votes: number; members: number; owner: string | null; live: boolean;
};
export type Friend = Person & { status: "pending" | "accepted"; incoming: boolean };
export type State = { me: Me | null; clans: Clan[]; mine: string[]; friends: Friend[] };
export type Msg = { seq: number; id: string; body: string; at: string; user: Person };
export type Pulse = { latest: Record<string, number>; requests: number; friendsOnline: string[]; live: { id: string; slug: string; title: string }[] };

export async function api<T = Record<string, unknown>>(path: string, body?: unknown, method?: string): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const r = await fetch(path, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "You seem to be offline." } as T & { error?: string } };
  }
}

export const icon = (name: string) => `/ui/i-${name}.webp`;
export const avatarSrc = (name: string) => `/ui/avatar-${name}.webp`;
export const dmChannel = (a: string, b: string) => `dm:${[a, b].sort().join(":")}`;

// which message you last saw in each channel (unread dots), kept in this browser
const READ_KEY = "vt-read";
export function readMarks(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(READ_KEY) ?? "{}");
  } catch {
    return {};
  }
}
export function markRead(channel: string, seq: number) {
  const m = readMarks();
  if ((m[channel] ?? 0) >= seq) return;
  m[channel] = seq;
  localStorage.setItem(READ_KEY, JSON.stringify(m));
  window.dispatchEvent(new Event("vt-read"));
}

export const timeAgo = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
