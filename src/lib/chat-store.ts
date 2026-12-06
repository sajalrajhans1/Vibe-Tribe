// v15: an append-only message log for the community: chat channels and the meeting signals that set up calls.
// Postgres (one indexed table, so a channel's newest messages are a cheap range read) with an in-memory fallback
// for local development. Messages carry a global sequence number; clients poll for "everything after N".
import { randomUUID } from "crypto";
import { Pool } from "pg";
import { namespace } from "./store";

export type Msg = { seq: number; id: string; channel: string; userId: string; body: string; at: string };

const g = globalThis as unknown as { __vtChatPool?: Pool; __vtChatReady?: Promise<void>; __vtChat?: { seq: number; log: Map<string, Msg[]> } };
const usePg = !!process.env.DATABASE_URL;
const KEEP_IN_MEMORY = 300; // per channel, local development only

function pool() {
  g.__vtChatPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  return g.__vtChatPool;
}

async function ready() {
  if (!usePg) {
    g.__vtChat ??= { seq: 0, log: new Map() };
    return;
  }
  g.__vtChatReady ??= (async () => {
    await pool().query(`
      CREATE TABLE IF NOT EXISTS messages (
        seq bigserial PRIMARY KEY, id uuid NOT NULL, channel text NOT NULL, user_id text NOT NULL,
        body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
      CREATE INDEX IF NOT EXISTS messages_channel_seq ON messages (channel, seq);
    `);
  })();
  return g.__vtChatReady;
}

const row = (r: { seq: string | number; id: string; channel: string; user_id: string; body: string; created_at: Date }): Msg => ({
  seq: Number(r.seq), id: r.id, channel: r.channel, userId: r.user_id, body: r.body, at: new Date(r.created_at).toISOString(),
});

// v18: a judge's channels live under "demo:" (see store.ts); callers always see the plain channel name
const strip = (m: Msg, ns: string): Msg => (ns && m.channel.startsWith(ns) ? { ...m, channel: m.channel.slice(ns.length) } : m);

/** Adds a message; `at` back-dates it (used only when a world is first filled). */
export async function append(name: string, userId: string, body: string, at?: string): Promise<Msg> {
  await ready();
  const ns = await namespace(), channel = ns + name;
  if (!usePg) {
    const m: Msg = { seq: ++g.__vtChat!.seq, id: randomUUID(), channel: name, userId, body, at: at ?? new Date().toISOString() };
    const list = g.__vtChat!.log.get(channel) ?? [];
    list.push(m);
    if (list.length > KEEP_IN_MEMORY) list.splice(0, list.length - KEEP_IN_MEMORY);
    g.__vtChat!.log.set(channel, list);
    return m;
  }
  const r = await pool().query(
    "INSERT INTO messages (id, channel, user_id, body, created_at) VALUES ($1, $2, $3, $4, COALESCE($5::timestamptz, now())) RETURNING *",
    [randomUUID(), channel, userId, body, at ?? null],
  );
  return strip(row(r.rows[0]), ns);
}

/** Messages after `after` (oldest first), or the newest `limit` when `after` is 0. */
export async function read(name: string, after = 0, limit = 60): Promise<Msg[]> {
  await ready();
  const ns = await namespace(), channel = ns + name;
  if (!usePg) {
    const list = g.__vtChat!.log.get(channel) ?? [];
    return after ? list.filter((m) => m.seq > after).slice(0, limit) : list.slice(-limit);
  }
  const r = after
    ? await pool().query("SELECT * FROM messages WHERE channel = $1 AND seq > $2 ORDER BY seq LIMIT $3", [channel, after, limit])
    : await pool().query("SELECT * FROM (SELECT * FROM messages WHERE channel = $1 ORDER BY seq DESC LIMIT $2) t ORDER BY seq", [channel, limit]);
  return r.rows.map((x) => strip(row(x), ns));
}

/** The newest sequence number in each channel (for unread dots). */
export async function latest(channels: string[]): Promise<Record<string, number>> {
  await ready();
  const out: Record<string, number> = {};
  if (!channels.length) return out;
  const ns = await namespace();
  if (!usePg) {
    for (const c of channels) out[c] = g.__vtChat!.log.get(ns + c)?.at(-1)?.seq ?? 0;
    return out;
  }
  const r = await pool().query("SELECT channel, max(seq) AS seq FROM messages WHERE channel = ANY($1) GROUP BY channel", [channels.map((c) => ns + c)]);
  for (const c of channels) out[c] = 0;
  for (const x of r.rows) out[(x.channel as string).slice(ns.length)] = Number(x.seq);
  return out;
}

export async function removeMessage(id: string) {
  await ready();
  if (!usePg) {
    for (const list of g.__vtChat!.log.values()) {
      const i = list.findIndex((m) => m.id === id);
      if (i >= 0) return void list.splice(i, 1);
    }
    return;
  }
  await pool().query("DELETE FROM messages WHERE id = $1", [id]);
}

/** Newest messages across public channels, for the admin back office. */
export async function recent(names: string[], limit = 100): Promise<Msg[]> {
  await ready();
  const ns = await namespace(), prefixes = names.map((p) => ns + p);
  if (!usePg) {
    return [...g.__vtChat!.log.entries()]
      .filter(([c]) => prefixes.some((p) => c === p || c.startsWith(p)))
      .flatMap(([, l]) => l)
      .sort((a, b) => b.seq - a.seq)
      .slice(0, limit);
  }
  const like = prefixes.map((p) => p.replace(/[%_]/g, "\\$&") + "%");
  const r = await pool().query("SELECT * FROM messages WHERE channel LIKE ANY($1) ORDER BY seq DESC LIMIT $2", [like, limit]);
  return r.rows.map((x) => strip(row(x), ns));
}

/** Signals older than a few minutes are useless; keeps the table small. */
export async function pruneSignals() {
  await ready();
  if (!usePg) {
    const cut = new Date(Date.now() - 10 * 60_000).toISOString();
    for (const [c, l] of g.__vtChat!.log) if (c.startsWith("sig:")) g.__vtChat!.log.set(c, l.filter((m) => m.at > cut));
    return;
  }
  await pool().query("DELETE FROM messages WHERE channel LIKE 'sig:%' AND created_at < now() - interval '10 minutes'");
}
