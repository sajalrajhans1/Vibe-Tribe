# Vibe Tribe

A living isometric city of builders, made for the DollarVibeClub hackathon. Every building is a member's business: hover to light up its base, click to fly in, open the profile, vote it bigger. The Tribe Center tower stands in the middle with a giant **JOIN VIBE TRIBE** ring turning behind it, and new members' buildings go up on the glowing open building sites once an admin approves them.

## Run it locally

Requires Node 22.

```bash
npm install
npm run dev          # http://localhost:3000
```

Without `DATABASE_URL` the app keeps everything in memory (it resets on restart) and seeds ten demo brands. In development the access codes `member-local` and `admin-local` work on `/login`.

## Environment

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Tables are created on first use. Without it, data lives in memory. |
| `SESSION_SECRET` | Signs the session cookie. Set a long random string in production. |
| `VT_MEMBER_CODE` | Access code that signs a member in on `/login` with a listed room. |
| `VT_ADMIN_CODE` | The shared admin password: with the admin email it signs an admin in (the Admin tab on `/login`, or `/admin`) and opens the back office. |
| `VT_ADMIN_EMAIL` | Optional. The shared admin email (default `admin@vibetribe.app`). |
| `PORT` | Port for `npm start` (default 8080). |

## Build and deploy

```bash
npm run build        # runs the weight budget first (scripts/check-weight.mjs)
npm start
```

The prebuild check fails the build if any file in `public/` is over 120 KB or if the worst-case first view grows past 1.1 MB on desktop or 0.75 MB on a phone.

## Pages

- `/` — the city. `/p/<slug>` opens straight onto a room's profile (shareable).
- `/join` — 1) simulated DollarVibeClub membership, 2) "List your room — $10" in test mode (no card is collected), 3) the four ways to build a room.
- `/login` — email plus access code.
- `/dashboard` — route ticks, API keys with ready MCP snippets, the PDF brief, PNG upload, the profile form, desktop and phone previews of the draft, submit for review.
- `/admin` — review queue: preview each draft, pick an open plot, approve, or send it back with a note.
- `/preview/<roomId>` — the city with a private draft placed on its proposed plot (owner and admins only).

Every route writes to one private draft. Visitors only ever see the last approved version.

## The four routes

Each tick on the dashboard is set only by a real authenticated call.

1. **MCP** — `POST /api/mcp`, Streamable HTTP with plain JSON responses, `Authorization: Bearer vt_…`. Tools: `get_room_brief`, `save_profile`, `upload_room_art`, `submit_for_review`, `get_status`.
2. **API** — `GET/PUT /api/v1/draft`, `POST /api/v1/draft/art` (raw PNG body or JSON `{ url | png_base64 }`), `POST /api/v1/draft/submit`, `GET /api/v1/brief`, `GET /api/v1/me`.
3. **PDF** — `GET /api/brief.pdf`: steps, the template at its original size, art rules, the questions and a prompt for an image model.
4. **Upload** — a transparent PNG on the dashboard (`POST /api/upload`). It is checked (512–4096 px, at most 8 MB, at least 25% transparent, clear corners and edges) and stored as WebP.

### Connect an agent

Create an API key on `/dashboard`, then:

**Claude Code**

```bash
claude mcp add --transport http vibe-tribe https://<your-host>/api/mcp \
  --header "Authorization: Bearer vt_YOUR_KEY"
```

**Gemini CLI** (`~/.gemini/settings.json`)

```json
{
  "mcpServers": {
    "vibe-tribe": {
      "httpUrl": "https://<your-host>/api/mcp",
      "headers": { "Authorization": "Bearer vt_YOUR_KEY" }
    }
  }
}
```

**Codex** (`~/.codex/config.toml`)

```toml
[mcp_servers.vibe-tribe]
url = "https://<your-host>/api/mcp"
bearer_token_env_var = "VIBE_TRIBE_KEY"
```

Then ask the agent to "build my Vibe Tribe room".

**curl**

```bash
curl -X PUT https://<your-host>/api/v1/draft \
  -H "Authorization: Bearer vt_YOUR_KEY" -H "content-type: application/json" \
  -d '{"tagline":"What it does","story":"Why I built it"}'
```

`bash scripts/smoke-api.sh [base-url]` runs all four routes end to end against a running server.

## Votes

One vote per member per room, changeable. Every 10 net votes makes the building 6% bigger (up to 6 times), with a toast; dropping back below the threshold shrinks it again.

## Art

All world art (the city plate, the outer city, the buildings, the Tribe Center and the building sites) was generated with Skycastle; the job log is in `design/ASSETS.md`. Code draws only interface chrome and light and motion effects: the rounded panel, the JOIN ring, the glow around a hovered building and around each open plot, the open-plot labels and the film grain. The plate is painted from a colour-coded layout guide with every lot as an empty pad (`scripts/make-lots.mjs`, `scripts/make-guide.mjs`); spare pads are painted over as gardens (`scripts/reserve-crop.mjs`, `scripts/reserve-paste.mjs`), the river and sea at the edges were repainted as more city (`scripts/edge-crop.mjs`, `scripts/edge-paste.mjs`), and a wider outer city with a harbour bay was outpainted around the plate (`scripts/outer-crop.mjs`, `scripts/make-outer.mjs`). Sprites are cut out with `scripts/cutout.mjs` and shipped as AVIF and WebP in a few widths by `scripts/optimize-sprites.mjs`. See `CREDITS.md` for the brand logos.
