import { createKey, listKeys, type ApiKey } from "@/lib/auth";
import { json, sessionMember } from "@/lib/http";

const view = (k: ApiKey) => ({ id: k.id, prefix: k.prefix, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt, revokedAt: k.revokedAt });

export async function GET() {
  const m = await sessionMember();
  if ("res" in m) return m.res;
  return json({ keys: (await listKeys(m.user.id)).map(view) });
}

/** Makes an API key. Its full text is returned this once and never stored. */
export async function POST() {
  const m = await sessionMember({ paid: true });
  if ("res" in m) return m.res;
  const { key, token } = await createKey(m.user.id);
  return json({ key: view(key), token }, 201);
}
