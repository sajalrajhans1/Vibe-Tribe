import { getImage } from "@/lib/store";

// Member art from the store. Ids are random and never reused, so the response is immutable.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[a-f0-9-]{36}-(480|960)$/.test(id)) return new Response("Not found", { status: 404 });
  const img = await getImage(id);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: { "content-type": img.mime, "cache-control": "public, max-age=31536000, immutable" },
  });
}
