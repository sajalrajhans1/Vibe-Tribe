// MCP server (docs/world-v2-plan.md 11.4): stateless Streamable HTTP with plain JSON responses, Bearer API keys.
// Every tool works on the caller's private draft and creates it if missing (source: mcp).
import { ArtError, pngFrom, processRoomPng } from "@/lib/art";
import { MOTION_HELP, MOTIONS } from "@/lib/types";
import { userFromBearer, type User } from "@/lib/auth";
import { brief, draftView, myRoom, ProfileInput, submitDraft, touchDraft } from "@/lib/drafts";
import { HOW_TO_KEY, origin } from "@/lib/http";
import { choosePresets } from "@/lib/choose";
import { presetsForAgents } from "@/lib/presets";
import { saveUpload } from "@/lib/social";

const VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

type Rpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const str = (description: string) => ({ type: "string", description });
const TOOLS = [
  {
    name: "get_room_brief",
    description: "Everything needed to build this member's Vibe Tribe room: the template image URL, camera and light, art rules, the profile questions and a ready prompt for an image model. Creates the private draft if missing.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "save_profile",
    description: "Save profile fields to the member's private draft. Send only the fields you have; ask the member the questions from get_room_brief first.",
    inputSchema: {
      type: "object",
      properties: {
        name: str("Product or brand name"), tagline: str("One line: what it does"), story: str("Why it was built and where it is going"),
        category: str("e.g. Developer tools"), audience: str("Who it is for"), problem: str("The problem it solves"), price: str("What it costs"),
        location: str("Country"), stat: str('A dated user or sales count, e.g. "1,200 users on 5 Dec 2026"'), contact: str("How to get in touch"),
        ctaLabel: str("Main button label"), ctaUrl: str("Main button link (https://…)"), accent: str("Brand colour, hex like #3ee08a"),
        logo: str("A square logo image link (https://…), shown on your building's rooftop sign until you send your own building art"),
        owner: str("The owner's name, shown under the brand name"),
        motion: { type: "string", enum: [...MOTIONS], description: "A light effect drawn over the building: " + MOTIONS.map((m) => `${m} = ${MOTION_HELP[m]}`).join("; ") },
        updates: { type: "array", maxItems: 10, description: "Dated news, newest first (replaces the list; use post_update to add one)", items: { type: "object", properties: { date: str("YYYY-MM-DD"), text: str("The update, one or two sentences") }, required: ["date", "text"] } },
        featured: { type: "array", maxItems: 6, items: { type: "object", properties: { title: str("Title"), description: str("One line"), url: str("Link") }, required: ["title"] } },
      },
    },
  },
  {
    name: "upload_room_art",
    description: "Upload the room's building as a transparent PNG built on the template (512-4096 px a side, at most 8 MB, at least 25% transparent, clear corners and edges). Send png_base64 or an https url.",
    inputSchema: { type: "object", properties: { png_base64: str("The PNG file, base64-encoded"), url: str("An https URL of the PNG") } },
  },
  {
    name: "get_presets",
    description: "Ready-made buildings (each with a rooftop sign that shows the logo), logos and banners, with what each one suits. Use them when the member has no building art: pick what fits their answers.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "choose_presets",
    description: "Save preset picks from get_presets on the member's draft: a building, a banner, and a logo only if the member has none of their own. Send any of them.",
    inputSchema: { type: "object", properties: { building: str("A building id, e.g. tech"), banner: str("A banner id, e.g. banner-4"), logo: str("A logo id, e.g. logo-5 (only if the member has no logo)") } },
  },
  {
    name: "upload_logo",
    description: "Upload the member's own logo (PNG, JPG or WebP; a square works best). Send image_base64 (the file's bytes, base64, optionally as a data: URL) or an https url. It goes on the building's rooftop sign.",
    inputSchema: { type: "object", properties: { image_base64: str("The image file, base64-encoded"), url: str("An https URL of the image") } },
  },
  {
    name: "post_update",
    description: "Add a dated update (today) to the top of the profile's Updates tab. Like every edit, it goes live once an admin approves the draft.",
    inputSchema: { type: "object", properties: { text: str("The update, one or two sentences") }, required: ["text"] },
  },
  {
    name: "submit_for_review",
    description: "Submit the draft for admin review. It needs at least a tagline and a story. Visitors keep seeing the last approved version until an admin approves this one.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_status",
    description: "The draft's status (draft, pending, approved or sent back with a note) and which routes have touched it.",
    inputSchema: { type: "object", properties: {} },
  },
];

const text = (data: unknown, isError = false) => ({ content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }], ...(isError ? { isError: true } : {}) });

async function callTool(u: User, name: string, args: Record<string, unknown>, req: Request) {
  switch (name) {
    case "get_room_brief": {
      const r = await touchDraft(u, "mcp");
      return text(brief(origin(req), u, r));
    }
    case "save_profile": {
      const p = ProfileInput.safeParse(args);
      if (!p.success) return text({ error: "Some fields are invalid", issues: p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, true);
      return text({ saved: Object.keys(p.data), ...draftView(await touchDraft(u, "mcp", { profile: p.data })) });
    }
    case "upload_room_art": {
      try {
        const { art, warnings } = await processRoomPng(await pngFrom(args as { png_base64?: string; url?: string }));
        return text({ ...draftView(await touchDraft(u, "mcp", { art })), warnings });
      } catch (e) {
        if (e instanceof ArtError) return text({ error: e.message }, true);
        throw e;
      }
    }
    case "get_presets":
      await touchDraft(u, "mcp");
      return text(presetsForAgents());
    case "choose_presets": {
      const out = await choosePresets(u, "mcp", { building: args.building as string | undefined, logo: args.logo as string | undefined, banner: args.banner as string | undefined });
      return "error" in out ? text({ error: out.error }, true) : text(out.view);
    }
    case "upload_logo": {
      try {
        let dataUrl = String(args.image_base64 ?? "");
        if (!dataUrl && typeof args.url === "string" && args.url.startsWith("https://")) {
          const res = await fetch(args.url, { signal: AbortSignal.timeout(10_000) });
          if (!res.ok) return text({ error: "That link couldn't be downloaded." }, true);
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 8_000_000) return text({ error: "The logo must be at most 8 MB." }, true);
          dataUrl = `data:${res.headers.get("content-type") ?? "image/png"};base64,${buf.toString("base64")}`;
        }
        if (!dataUrl) return text({ error: "Send image_base64 or an https url." }, true);
        if (!dataUrl.startsWith("data:")) dataUrl = `data:image/png;base64,${dataUrl}`;
        const logo = await saveUpload(dataUrl, "logo");
        return text({ logo, ...draftView(await touchDraft(u, "mcp", { profile: { logo } })) });
      } catch (e) {
        return text({ error: (e as Error).message || "That image couldn't be read." }, true);
      }
    }
    case "post_update": {
      const text1 = String(args.text ?? "").trim();
      if (!text1 || text1.length > 280) return text({ error: "Send text: one or two sentences (at most 280 characters)." }, true);
      const now = (await myRoom(u))?.draft?.profile ?? (await myRoom(u))?.live?.profile;
      const updates = [{ date: new Date().toISOString().slice(0, 10), text: text1 }, ...(now?.updates ?? [])].slice(0, 10);
      return text({ posted: updates[0], ...draftView(await touchDraft(u, "mcp", { profile: { updates } })) });
    }
    case "submit_for_review": {
      await touchDraft(u, "mcp");
      const out = await submitDraft(u);
      return "error" in out ? text({ error: out.error }, true) : text({ submitted: true, ...draftView(out.room) });
    }
    case "get_status": {
      const r = (await myRoom(u)) ?? (await touchDraft(u, "mcp"));
      return text(draftView(r));
    }
  }
  return null;
}

const reply = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const error = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handle(msg: Rpc, u: User, req: Request) {
  const isNote = msg.id === undefined;
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return reply(msg.id, {
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "vibe-tribe", title: "Vibe Tribe", version: "1.0.0" },
        instructions: "Builds the member's room in the Vibe Tribe city. Start with get_room_brief, ask the member its questions, save_profile, make the building on the template and upload_room_art, then submit_for_review.",
      });
    }
    case "ping":
      return reply(msg.id, {});
    case "tools/list":
      return reply(msg.id, { tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const out = await callTool(u, name, (msg.params?.arguments as Record<string, unknown>) ?? {}, req);
      return out ? reply(msg.id, out) : error(msg.id, -32602, `Unknown tool: ${name}`);
    }
    default:
      return isNote ? null : error(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  let body: Rpc | Rpc[];
  try {
    body = await req.json();
  } catch {
    return Response.json(error(null, -32700, "Parse error"), { status: 400 });
  }
  const u = await userFromBearer(req);
  if (!u || !u.listingPaidAt) {
    const why = u ? "List your room first: finish step 2 on /join ($10, test mode)." : `Missing or invalid API key. ${HOW_TO_KEY}`;
    const id = Array.isArray(body) ? null : body?.id;
    return Response.json(error(id, -32001, why), { status: 401 });
  }
  const msgs = Array.isArray(body) ? body : [body];
  const out = (await Promise.all(msgs.map((m) => handle(m, u, req)))).filter(Boolean);
  if (!out.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? out : out[0], { headers: { "cache-control": "no-store" } });
}

// stateless: no SSE stream to resume, no session to delete
export async function GET() {
  return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
}
export async function DELETE() {
  return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
}
