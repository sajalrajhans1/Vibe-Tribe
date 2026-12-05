// Tiny document store: Postgres (DATABASE_URL, injected by breezedeploy) with an
// in-memory fallback for local development. Data volumes are small, so collections
// are read whole and filtered in JS — simple and easy to hand over.
import { Pool } from "pg";

type Doc = Record<string, unknown> & { id: string };

const g = globalThis as unknown as {
  __vtPool?: Pool;
  __vtReady?: Promise<void>;
  __vtMem?: Map<string, Map<string, Doc>>;
  __vtImg?: Map<string, { mime: string; data: Buffer }>;
};

const usePg = !!process.env.DATABASE_URL;

function pool() {
  if (!g.__vtPool) g.__vtPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
  return g.__vtPool;
}

async function ready() {
  if (!usePg) {
    g.__vtMem ??= new Map();
    g.__vtImg ??= new Map();
    return;
  }
  g.__vtReady ??= (async () => {
    await pool().query(`
      CREATE TABLE IF NOT EXISTS docs (
        collection text NOT NULL, id text NOT NULL, data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (collection, id));
      CREATE TABLE IF NOT EXISTS images (
        id text PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
    `);
  })();
  return g.__vtReady;
}

export async function all<T extends Doc>(collection: string): Promise<T[]> {
  await ready();
  if (!usePg) return [...(g.__vtMem!.get(collection)?.values() ?? [])].map((d) => structuredClone(d) as T);
  const r = await pool().query("SELECT data FROM docs WHERE collection = $1", [collection]);
  return r.rows.map((x) => x.data as T);
}

export async function get<T extends Doc>(collection: string, id: string): Promise<T | null> {
  await ready();
  if (!usePg) {
    const d = g.__vtMem!.get(collection)?.get(id);
    return d ? (structuredClone(d) as T) : null;
  }
  const r = await pool().query("SELECT data FROM docs WHERE collection = $1 AND id = $2", [collection, id]);
  return (r.rows[0]?.data as T) ?? null;
}

export async function put<T extends Doc>(collection: string, doc: T): Promise<T> {
  await ready();
  if (!usePg) {
    if (!g.__vtMem!.has(collection)) g.__vtMem!.set(collection, new Map());
    g.__vtMem!.get(collection)!.set(doc.id, structuredClone(doc));
    return doc;
  }
  await pool().query(
    `INSERT INTO docs (collection, id, data) VALUES ($1, $2, $3)
     ON CONFLICT (collection, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
    [collection, doc.id, JSON.stringify(doc)],
  );
  return doc;
}

export async function remove(collection: string, id: string) {
  await ready();
  if (!usePg) return void g.__vtMem!.get(collection)?.delete(id);
  await pool().query("DELETE FROM docs WHERE collection = $1 AND id = $2", [collection, id]);
}

export async function putImage(id: string, mime: string, data: Buffer) {
  await ready();
  if (!usePg) return void g.__vtImg!.set(id, { mime, data });
  await pool().query(
    "INSERT INTO images (id, mime, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data",
    [id, mime, data],
  );
}

export async function getImage(id: string) {
  await ready();
  if (!usePg) return g.__vtImg!.get(id) ?? null;
  const r = await pool().query("SELECT mime, data FROM images WHERE id = $1", [id]);
  return r.rows[0] ? { mime: r.rows[0].mime as string, data: r.rows[0].data as Buffer } : null;
}
