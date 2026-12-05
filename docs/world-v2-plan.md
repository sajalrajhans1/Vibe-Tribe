# Vibe Tribe — World v2 implementation plan

**Goal:** make the world look and feel like Zero University's city, but with our own original art.

Written 5 Dec 2026 at about 14:50 CET (19:20 IST) by Claude (Opus 5.5). It is for Opus 5.5 at High effort to carry out.

Inputs:
- the full challenge brief (21 pages);
- a review of the current build at `localhost:3000`, on desktop and on a phone held sideways (landscape);
- a hands-on teardown of https://why.zero.university/ (its main world view);
- the live Skycastle Studio model catalogue.

> **Status:** plan only. Nothing in here is built yet. Carry it out phase by phase (section 13), and stop at each gate.

---

## 0. Read this first

### 0.1 How to work

- **Two tracks run in parallel:**
  - **Track A** is asset generation in Skycastle. It is asynchronous: at most 4 jobs can be pending at once, and each takes about 30–90 s.
  - **Track B** is code.
  - Always submit Track A jobs first, then write code while they render.
- **Times:** given in CET with IST in brackets.
  - The hackathon ends at **24:00 CET (04:30 IST)**.
  - Submissions open at about 22:00 CET.
  - BreezeDeploy locks deploys at 02:30 CET on 6 Dec.
  - Section 13 assumes work starts at 15:00 CET. If it starts later, shift P0–P3 by the delay and take the time out of P5 (polish), never out of P4 (eligibility).
- **Work location:**
  - Work on a branch `world-v2` cut from `main`.
  - Merge to `main` only at a milestone and only with the user's OK. BreezeDeploy deploys from `main`.

### 0.2 Non-negotiable rules

1. **World art comes from Skycastle Studio MCP. Never draw it in code.**
   - No SVG or CSS roads, lanes, trees, lawns, sidewalks, buildings, billboards, tower slabs or signs.
   - Code may only draw:
     - UI chrome: HUD, pins, cards, profile, dock;
     - light and motion overlays: beam pulse, ring text, halos, outlines. These are the brief's CSS/SVG motion bonus.
2. **No people in any art.**
   - This covers figures, figurines, mannequins, crowds, and drivers in vehicles.
   - Also avoid animals.
   - Never pass photos of people as image references.
3. **Original art only.**
   - Never give Skycastle Zero University screenshots or files as references.
   - Never copy their hologram shape, copy text, fonts or code. Describe the qualities you want in words.
   - DVC takes ownership of the winning entry, so every asset must be ours and recorded in `design/ASSETS.md` and `CREDITS.md`.
4. **Keep it super lightweight** (standing user rule, saved in memory). Section 9 has the budget.
   - Images ship as WebP or AVIF only.
   - No file in `public/` over 120 KB.
   - Lazy-load everything that is not in the first view.
   - Add no new runtime dependencies. In particular, **no three.js** (see 3.3).
5. **Deploy only when the user asks.**
   - Work locally and share http://localhost:3000 plus the LAN address (section 8.6).
   - At a milestone, *ask* before deploying.
6. **Never print or commit secrets.** This includes the BreezeDeploy API key, the session secret and the access codes.
7. **Stop the dev server before `next build`.** Building while `next dev` runs breaks dev with 500 errors. For production checks, use the `prod` launch config on port 3100 instead.
8. **Commits:** only at milestones or when asked. End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
9. **Where the brief and taste conflict, the brief wins.** That covers: hover lifts the block slightly and shows its name, click flies closer, the mainframe opens the profile, `/p/slug` deep links, net votes set the height, and the page never scrolls.
10. **Hourly milestone:** when the cron fires, write a title plus exactly two sentences in a copy-ready code block.

---

## 1. What "done" looks like

When a first-time visitor lands, they see:

- **The frame:** a rounded, inset, full-bleed painted city with no edges, no white canvas and no repeated tiles.
- **The centre:** Tribe Center sits slightly below centre.
  - A translucent teal light column rises from its arch.
  - A ring of text, "JOIN VIBE TRIBE · OPEN YOUR ROOM", turns slowly around it.
- **The member rooms:** ten brand buildings packed edge to edge around the plaza, as in brief p10.
  - Each one is shaped and dressed like its brand, with a rooftop emblem and its logo on the facade.
  - Each has a floating logo pin above it.
- **Open plots:** survey stakes or hoardings around the cluster show where the next rooms can join.
- **The wider city:** beyond the parkland of the Commons, a pale, muted painted city with a river and bridges, forested hills, a beach and a turquoise sea.
- **The controls:** frosted-glass HUD controls, and a bottom dock with a black **Open your room** pill.

**Acceptance (measurable; section 14 shows how to test each):**

| # | Check | Pass |
|---|---|---|
| D1 | No white canvas | 300 random camera states at 1440×900, 1920×1080, 844×390 and 390×844 all keep the viewport inside the painted plate, including mid-drag rubber banding |
| D2 | No hidden offices | At the default view on desktop and phone landscape, each of the 10 rooms is at least 70% unobstructed (mask-sampled) |
| D3 | Legibility | Every room shows a logo pin at the default zoom. Hover (or press on touch) shows name and category within 120 ms |
| D4 | No repetition | No image URL appears twice in the world layer, except plot and podium sprites |
| D5 | No code-drawn world | The world layer contains no SVG or CSS shapes for ground, roads, trees, buildings or signs |
| D6 | Weight | `npm run build` passes check-weight v2. At the default camera, the settled first view is ≤ 1.1 MB on desktop and ≤ 0.75 MB on phone (section 9) |
| D7 | Smoothness | Panning and zooming run at ≥ 55 fps on desktop and ≥ 45 fps on a mid-range phone in landscape. There are 0 React commits while dragging |
| D8 | Flows | Join morph; beacon click; tour ◀ ▶; room card; profile opens and closes back to the same spot; `/p/slug` deep link |
| D9 | Phone | Landscape: HUD inside the safe areas, all touch targets ≥ 40 px, card as a right-hand panel. Portrait still fully usable |
| D10 | Eligibility | MCP, API key, PDF download and PNG upload each create a private draft. Admin approval places the room |

---

## 2. Where we are today

Measured at 14:20 CET. Current commit is 86bb1ef, which is not deployed; the live site runs 136efa6.

### 2.1 Problems, with evidence

1. **Offices hidden behind the white plaza.**
   - The plaza `<img>` has a fixed `zIndex: 1012`. Rooms get `1000 + (gx+gy)*10 + 5`.
   - That puts **5 of the 10 rooms underneath it**:

     | Room | z-index |
     |---|---|
     | Vestige | 985 |
     | breezedeploy | 995 |
     | VITAL | 995 |
     | CoLateral | 1005 |
     | NovaFront | 1005 |

   - The plaza is also drawn at `PLAZA_FILL 1.12`, 12% wider than its 2×2 footprint, so it spills onto those cells.
   - The CSS "VIBE TRIBE" mega sign (`zIndex 1013`, on two legs) stands over Vestige.
   - Pole billboards stand behind every room and overlap the neighbours.
2. **Repetition.**
   - The world layer has 155 `<img>` elements. **134 of them are the same 8 scenery sprites**: park ×24, sports ×20, townhouses ×18, canal ×18, cafés ×17, apartments ×14, office ×13, grove ×10.
   - The result reads as "a small town, then a grid of roads and houses".
3. **World drawn in code.**
   - 1,227 SVG nodes: an asphalt rectangle, lane lines, lawns, dashed plots, sidewalks, SVG trees and tower slabs.
   - Plus the CSS mega sign and CSS billboards.
   - In total, 1,546 DOM nodes.
4. **Weak legibility.** Identity only appears on hover. The billboards are tiny and skewed. There are no logos on the buildings.
5. **Feel.**
   - No pan inertia, and the zoom steps are abrupt.
   - The camera lives in React state, so every frame re-renders.
   - `--iz` is written on the world element every frame, which restyles every child.
   - The hover `drop-shadow` runs as an infinite animation.
   - The HUD uses `backdrop-filter` pills over a moving world.
6. **Phone landscape (844×390).** The HUD takes about 35% of the height. The mega sign is cut off. The hint collides with the dev badge. The rooms are tiny at the default zoom.

### 2.2 Keep (it works)

- The data model (`Room`, `Profile`, `RoomArt`).
- The seed of 10 brands on the grid from brief p10.
- `openCells` adjacency.
- `ensureSeed` refresh, which keeps votes.
- The Postgres store with its memory fallback.
- `/p/[slug]` with OG metadata.
- `ProfileCard` content.
- Alpha-mask hit testing.
- The cutout pipeline idea.
- The brand research in `design/brands/` (`BRANDS.md`, logos, landing screenshots).
- `check-weight` as a prebuild gate.
- The locked art style, whose reference render is `design/raw2/colateral.png`.

---

## 3. Zero University teardown

Measured in Chrome on 5 Dec. The tab is left open in the user's Chrome at the world view.

### 3.1 Tech: does it use images or three.js?

**Both.**

- **The renderer:** one full-screen WebGL2 `<canvas id="webgl">` drawn by three.js r160 (`window.__THREE__ === "160"`).
  - The bundle is a Vite build, `main-*.js`, 329 KB compressed.
  - Audio runs on Howler.js.
- **The city itself is not 3D.** It is one pre-rendered painting shipped as a single GPU texture:
  - `assets/atlases/world.ktx2`, 3.0 MB, Basis/KTX2;
  - mipmaps off, linear filtering;
  - loaded lazily for the last stage, with idle-time GPU uploads.
- **Mobile atlases:** some textures have phone variants, for example `clouds-mobile.ktx2`.
- **Where 3D is used:** Draco GLB models and KTX2 atlases serve the long intro story (hands, glass, money, certificates). The world itself only adds a tiny origami-dog GLB.
- **Company cards:** use short MP4 loops of 380–540 KB each, fetched only when a card opens.
- **Audio:** ambient MP3 loops per stage (112–328 KB) plus tiny UI sound effects (2–35 KB).

**What this means for us:** the look comes from **one big, unique painting**, not from 3D. We can reach it with images in the DOM, Leaflet-style tiles, and no three.js.

### 3.2 What the world view does (observed)

- **Inset frame:** the world sits in a rounded rectangle, with about a 10 px margin and about a 24 px radius.
- **Painted aerial city.** Hero buildings are shaped like their brand:
  - a McDonald's fries box;
  - a black Netflix tower with a red N;
  - a Nike swoosh roof;
  - a faceted Nvidia tower;
  - a Notion cube;
  - a Meta infinity loop;
  - a Nintendo cube with a Mario star.

  Logos are painted large on roofs and facades. Generic buildings are desaturated. The roads are organic, and there is a river with bridges, a beach and sea, and rocky hills. **Nothing repeats.**
- **Central landmark:** a translucent glowing green hologram cylinder over a dome, with "JOIN THE WAITLIST" text circling it. You can see the city through it.
- **Pins:** small white glass dots, on featured buildings only.
  - Hover gives a hand cursor.
  - Click makes the camera ease over, and a white card slides in on the right on desktop. The card has a looping video header with a logo pill, a mono kicker (the role), a title, a description, tool chips and a black CTA.
  - Clicking the empty map closes it. Esc does not.
- **Controls:**
  - Drag to pan. The bounds are tight: at minimum zoom you can barely move, and you never see past the painting.
  - +/− zoom with easing, within a narrow range.
  - ◀ ▶ fly to the previous/next featured company and open its card.
  - A glass joystick at bottom left.
- **HUD:**
  - Top-left: a round sound toggle.
  - Top-right: an XP pill.
  - Top-centre: a stage ruler.
  - Bottom-centre dock: a green orb, a big black **Join Beta** pill and a round ≡ menu.
  - A pill above the dock: "Beta is open to everyone · Start now".
  - The Join pill **morphs in place** into ← | email field | **Join Beta**.
  - The menu expands upward into a frosted panel.
- **Type:** a serif display face, mono kickers and a clean sans.

### 3.3 What we take, and what we leave

| Take (interaction and quality patterns) | Leave |
|---|---|
| One continuous, unique painted world with organic roads and water, and nothing repeating | Their art, their buildings, and any reference image from their site |
| Tight camera bounds: never show outside the painting | Their intro story, XP gamification and stage ruler |
| Smooth eased zoom, pan inertia, fly-to camera, card docked on the right | Their hologram cylinder and dome. Ours is an arch beacon with a light column (section 7.6) |
| Pins on featured buildings, plus brand-shaped architecture with big logos | three.js and KTX2. We get the look with DOM images, which keeps us light |
| A glowing, translucent central landmark that is also the Join CTA | Their fonts (PP Supply, STK Bureau, both commercial) |
| Dock: orb + black pill + menu; the pill morphs into an email field; a frosted menu | Video cards (heavy). Ours use the landing screenshot with a slow CSS pan |
| ◀ ▶ tour, glass HUD buttons, rounded inset frame, quiet ambient sound | |

---

## 4. Art direction v2

### 4.1 Concept: "Tribe Commons on the coast"

- **The Commons:** the member district, a **10×10-cell parkland campus** in the middle of a painted coastal city.
- **Tribe Center** (the plaza plus the arch beacon) is its heart. The brief's "arch is the first landmark" stays.
- **Rooms are complete buildings**, with a roof, facades, a rooftop brand emblem and a facade logo. They stand on **thin plinths**, packed edge to edge like the brief's map, so the district reads as one dense, growing block.
- **Around the Commons:** a unique, **muted** painted city, a river with three bridges, forested hills with a reservoir, a beach, a marina and a turquoise sea. This is non-interactive backdrop.
- **Only member buildings** are saturated, carry logos and pins, and glow on hover. So any building that "pops" is a business you can open, which makes the city legible at a glance.
- **Rooftop emblems** use the brief's own brand icons (p5). This gives each building a Zero-style silhouette:

| Room | Emblem (brief p5 icon) | Accent |
|---|---|---|
| CoLateral | giant pixel-tile canvas wall + blue Beam Buddy cube-robot statue | `#2f8cff` |
| breezedeploy | white-and-teal rocket on a small launch pad | `#0fb5ae` |
| TOMMYYIPXYZ | giant vintage video camera + red play sign, straw-hat canopy | `#ff3355` |
| VITAL | chrome and red-orange dumbbell | `#e0553a` |
| DollarVibeClub | gold isometric "DVC Square" cube monument | `#d9b25f` |
| B2G Pomodoro | tomato-red clock tower with a stopwatch face | `#f2b84b` |
| NovaFront | big presentation board on an easel | `#365cf5` |
| Hey Quad | glossy black rotary phone with a lime ring | `#b9f34b` |
| YipLabs.be | open laptop sculpture with a bold W on screen | `#0f9b7a` |
| Vestige | monumental bronze classical column | `#c18a36` |

### 4.2 Style bible

Prepend this verbatim to every image prompt except the beam, the cloud shadows and the audio:

```
STYLE: Photoreal tilt-shift miniature diorama in the exact visual style of the reference render —
architectural-model realism, crisp edges, soft ambient occlusion, gentle depth of field.
CAMERA: true isometric 2:1 dimetric — floor edges run 2 px across for every 1 px up, verticals
stay vertical, no perspective convergence. LIGHT: soft late-morning sun from the upper left,
short soft shadows falling to the lower right. PALETTE: warm white stone, pale concrete, brushed
aluminium, clear and smoked glass, light oak, manicured greenery; low overall saturation so the
named brand accent is the only strong colour; airy, optimistic, premium corporate mood.
STRICT: no people, no human figures, no figurines, no mannequins, no animals, no readable text
except the brand mark this prompt names, no watermark, no border, no UI.
```

Add this background suffix to every **sprite**. Magenta works for every subject, including greenery and pale buildings:

```
BACKGROUND: isolate the subject on a perfectly flat, evenly lit pure magenta (#FF00FF) background.
Never use magenta or purple on the subject. No cast shadow on the background beyond the plinth.
```

### 4.3 Palette, type and UI materials

- **Tokens.** These are taken from the brief's example palette, so they read as on-brief:

  ```
  --ink #10151D  --outline #F4F1E9  --sign #F2C06B  --screen #72C6BD  --muted #566675
  ```

  Add:
  - `--pill #111418` for the primary black pill;
  - `--glass rgba(255,255,255,.74)`;
  - `--glass-solid rgba(250,250,247,.96)` for phones, where there is no blur.
- **Frame:** the page background is `--outline`. The stage is inset by 10 px with a 24 px radius on desktop, and by 6 px with a 14 px radius on phone. It has a soft outer shadow.
- **Type:** zero new font files. This follows the "one font" rule.
  - **Inter** (already loaded) for UI.
  - A **system serif** for display words: `"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`. Use it for "Tribe Center", room names in cards, and the hero of the join sheet.
  - **System mono**, uppercase with tracking `.14em`, for kickers.
- **Glow colour** for the beam, ring, pins and focus: `--screen` (#72C6BD). Warm accents use `--sign`.

### 4.4 Remove completely

- `src/lib/scenery.ts` and `public/scenery/*`.
- The SVG ground: asphalt, lanes, lawns, dashed plots, walks and trees.
- The mega sign and the pole billboards, with their CSS.
- The SVG tower slabs.
- The halo infinite animation.
- The `--iz` per-frame variable.
- `worldCells` and `cellHash`.

The landing screenshots (`public/brands/*/board.webp`) **stay**. They become the room card's hero image.

---

## 5. World composition

### 5.1 Coordinates and constants

World units are iso **screen** coordinates, as today. `cellCenter(gx, gy) = ((gx-gy)*180, (gx+gy+1)*90)`.

| Constant | Value | Note |
|---|---|---|
| `TILE_W`, `TILE_H` | 360, 180 | Unchanged. The template depends on 2:1 |
| `ROOM_FILL` | 0.96 | Was 0.7. Plinths nearly touch |
| `PLAZA_FILL` | 0.98 | Was 1.12. **Never larger than its footprint** |
| `LEVEL_H` | 34 | Height of one podium storey |
| District (buildable) | gx, gy ∈ [−4, 5] | 10×10 = 100 cells, minus the 4 plaza cells = **96 rooms of capacity** |
| District diamond corners | top (0,−720), right (1800,180), bottom (0,1080), left (−1800,180) | |
| Plaza diamond corners | (0,0), (360,180), (0,360), (−360,180) | |
| Plate | `W = 6400`, `H = 6400 × h/w` of the generated plate (≈ 3572), centre (0,180) | Store it in `public/world/plate.json` |
| Plate bounds | x ∈ [−3200, 3200], y ∈ [−1606, 1966] | Recompute from `plate.json` |
| Guide raster | 2752×1536 px, s = 0.43 px/unit | `px = (x+3200)·s`, `py = (y+1606)·s` |
| `EDGE` | 160 world units | Safe margin inside the plate edge. The camera clamps to the plate minus `EDGE`, and rubber banding may only use this margin (7.2) |
| Centre detail area (L2c) | x ∈ [−2000, 2000], y ∈ [−936, 1296] | 4000×2233 units (the model's 2752:1536 shape): the Commons plus the ring boulevard, re-rendered at higher detail (A04c) |

In `src/lib/rooms.ts`, add `inDistrict(x,y) = x>=-4 && x<=5 && y>=-4 && y<=5`. `openCells` must only return cells for which it is true.

### 5.2 Composition map

This is the plate (16:9), in iso screen space:

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ FORESTED HILLS + reservoir lake     muted city      ░ beach ░  TURQUOISE SEA   │
│   (dark green)                          ╱╲             ░░  marina   ~~~~~~~~   │
│ river ≈≈≈╮      ring boulevard ──────╱    ╲────────     ░░ boardwalk ~~~~~~~   │
│          ╰≈≈╮  muted city blocks   ╱ COMMONS╲   muted city   ░  lighthouse ~~  │
│   bridge ═══╪══                   ╱ (parkland ╲                  ~~~~~~~~~~    │
│             ≈≈ parks             <  ◇ Tribe    >  glass campus · stadium       │
│   muted city ≈≈≈╮                 ╲  Center   ╱                                 │
│   train station  ╰≈≈ bridge ═══    ╲ 10×10   ╱   muted city blocks             │
│   botanical gardens ≈≈≈≈╮           ╲ lots  ╱                                   │
│   ─── rail line ─────────╰≈≈≈≈ (river leaves bottom edge)  ── rail line ────── │
└───────────────────────────────────────────────────────────────────────────────┘
```

### 5.3 Layout guide (`scripts/make-guide.mjs`, code-drawn on purpose)

The guide is a **technical input image**, not shipped art. It tells the model where everything goes.

- Draw it as SVG at 2752×1536, rasterise it with sharp to `design/world/guide.png`, and also write a copy with outlines on top for QA.
- Flat colours only. **No text.**

| Region | Colour | World-unit geometry (approximate; tune by eye) |
|---|---|---|
| Commons (district) | `#BFE3A8` | The district diamond, with faint lot-grid lines at 10% contrast (they become footpaths) |
| Plaza foundation | `#FFFFFF` | The plaza diamond |
| Ring boulevard | `#5B6168`, 70 u wide | The diamond offset 110 u outward; corner points perturbed by ±40 u for an organic feel |
| Sea | `#3BA6C4` | Top-right: (300,−1606) → (3200,−1606) → (3200,900) → (2900,760) → (2600,420) → (2350,60) → (1900,−300) → (1350,−700) → (900,−1050) → (500,−1400) |
| Beach | `#EEDDAF` | A 120 u band on the land side of the shoreline |
| Marina and boardwalk | `#C9C3B3` | Thin piers around (2500,200) and a walk along the beach |
| River | `#4FB3CF`, 110 u wide | Polyline (−3200,−1100) → (−2600,−820) → (−2150,−420) → (−2050,0) → (−2150,420) → (−1900,900) → (−1300,1350) → (−600,1700) → (−200,1966) |
| Bridges | `#D8D2C4` | Where the river meets the ring road, plus one more lower down |
| Hills and forest | `#2F6B3C` | Top-left: (−3200,−1606) → (−400,−1606) → (−700,−1200) → (−1200,−950) → (−1800,−700) → (−2400,−650) → (−3200,−500). Reservoir ellipse at (−2300,−1250), r 300×150, in river blue |
| Parks and gardens | `#7FBF6A` | Strips along the river; a botanical garden around (−2600,1400) |
| Muted backdrop city | `#9AA3A8` | Everything else outside the ring |
| Rail line | `#3E4349`, 24 u | Across the bottom, about y = 1750 |

### 5.4 Depth and occlusion rules (the hidden-office fix)

1. **One depth key for everything:**

   `depth = (max over footprint cells of gx+gy) * 10 + layerOffset`

   - Layer offsets: plot 1, podium 2, plaza 4, room 5, beacon 6, hover/focus +3. A room on the same diagonal as the plaza's front cell (DollarVibeClub at (2,0), Hey Quad at (0,2)) therefore draws just above the plaza, which is correct.
   - The plaza's front cell is (1,1), so its key is 2 (depth 24; beacon 26).
   - Rooms behind it (keys −2…1) now correctly draw **behind** the low plaza.
   - Rooms beside it never overlap the plaza floor, because `PLAZA_FILL ≤ 1`.
2. **The plaza art stays low.**
   - Everything except the arch must be under ⅙ of the plaza width.
   - The arch must be ≤ 0.45× the plaza width and slender.
   - The **beam is translucent** (`mix-blend-mode: screen`), so rooms behind it stay visible, as with Zero's glass cylinder.
3. **Height cap on rooms:** ≤ 0.9× the plot width in prompts. The emblem counts toward it.
4. **Occluder fade.** When a room is hovered or focused, every sprite with a higher depth that covers **at least 8%** of the room's opaque pixels gets `.ghost`: opacity .3, 150 ms. Measure coverage with the same 48×48 mask sampling as `__vt.occlusion()` (14.1), so the plaza only fades when it really is in the way. The beam fades to .25 too.
5. **Default framing:**
   - The plaza centre sits at 58% of the viewport height, so the row behind it (Vestige, breezedeploy, VITAL) shows fully above it.
   - The default zoom shows the whole first ring (section 7.2).
6. **No pole billboards and no mega sign.** Nothing stands on another room's cell.
7. **Test:** `__vt.occlusion()` (section 14) must report ≥ 70% for every room at the default view.

---

## 6. Asset plan (Track A)

### 6.1 Master list

Full prompts are in Appendix A. "Pro" means `google/gemini-3-pro-image` (Nano Banana Pro). "Flash" means `google/gemini-3.1-flash-image`. Both return **PNG only**, at 1K or 2K:

| Aspect | 2K output |
|---|---|
| 16:9 | 2752×1536 |
| 9:16 | 1536×2752 |
| 1:1 | 2048×2048 |

In the Priority column, **P1 = must have, P2 = should have, P3 = nice to have**. These are not the phases P0–P6 of section 13.

| ID | Asset | Model / params | References | Output (design → public) | Budget | Priority |
|---|---|---|---|---|---|---|
| A01 | **Plot master**: the empty 1×1 plot every room is built on | Pro, 1:1, 2K | `design/raw2/colateral.png` (style) | `design/raw3/plot-master.png` → cutout → `public/template/plot.webp` (1024, for agents) | ≤ 60 KB | P1 |
| A02 | Layout guide (script) | — | — | `design/world/guide.png` | — | P1 |
| A03 | **World plate** | Pro, 16:9, 2K (the maximum; 4K has never been observed) | guide (layout), colateral.png (style) | `design/raw3/plate.png` → `public/world/l0.*` + `l1/*` | AVIF: l0 ≤ 70 KB, tiles ≤ 60 KB | P1 |
| A04c | **Centre detail pass**: the Commons-and-ring crop of the plate (5.1), re-rendered | Pro, 16:9, 2K (edit) | the crop | `design/raw3/centre-hd.png` → `public/world/l2c/*` (4×2 tiles) | AVIF ≤ 60 KB per tile | P2 |
| A04q | Outer detail pass: 4 quadrant crops, re-rendered | Pro, 16:9, 2K (edit) | each crop | `public/world/l2/*` (32 tiles) | AVIF ≤ 60 KB per tile | P3 (cut first) |
| A05 | **Plaza v2**: arch, light well, thin plinth | Pro, 1:1, 2K (edit) | `design/raw2/plaza-lowrise-green.png` (edit), A01 (plinth) | `public/sprites/plaza-{640,960,1600}.*` | AVIF 960 ≤ 60 KB | P1 |
| A06 | Beam (light column on black) | Flash, 9:16, 1K | — | `public/sprites/beam.webp` (360×640) | ≤ 35 KB | P1 |
| A07 | Open plots ×3 (survey, hoarding, groundwork) | Flash, 1:1, 1K (edit) | A01 | `public/sprites/plot-{a,b,c}.webp` (480) | ≤ 35 KB each | P1 |
| A08 | Podium storey (vote "tile") | Flash, 1:1, 1K (edit) | A01 | `public/sprites/podium.webp` (480) | ≤ 30 KB | P1 |
| A09 | **10 brand rooms**, closed exteriors with emblem and logo | Pro, 1:1, 2K (edit) | A01 (footprint), `design/raw2/<slug>.png` (design), logo ref (see A12) | `public/rooms/<slug>-{320,480,960}.*` | AVIF 480 ≤ 28 KB | P1 |
| A10 | Dock orb (frosted teal glass sphere with the iso mark) | Flash, 1:1, 1K | — | `public/ui/orb.webp` (128) | ≤ 10 KB | P2 |
| A11 | Cloud shadows | Flash, 16:9, 1K | — | `public/world/clouds.webp` (1600, luminance → alpha) | ≤ 40 KB | P2 |
| A12 | Logo marks ×10. **Not generated**: brand-owned files, cropped | sharp | `design/brands/<slug>/*` | `public/brands/<slug>/mark.webp` (96) + `design/brands/<slug>/logo-ref.png` (512, on white, for prompts) | ≤ 6 KB | P1 |
| A13 | **Archetype library** (section 10.2) | Flash, 1:1, 1K (edit) | A01 | `public/library/<id>-{320,480}.*` | AVIF 480 ≤ 28 KB | P1: first 12; P2: all 24; P3: B variants |
| A14 | Interior cutaways that cross-fade in when a room is focused, closest to the brief's rooms with a mainframe inside | Pro edit of each **A09 output** (same footprint by construction) | A09 output, `design/raw2/<slug>.png` (interior ideas) | `public/rooms/<slug>-in-{480,960}.*` | as A09 | P3 |
| A15 | Ambient music loop | `google/lyria-3-clip-preview`, 30 s, mp3 | — | `public/audio/ambient.mp3` (24 s loop, 40 kbps mono) | ≤ 120 KB | P2 |
| A16 | UI sounds ×4 (tap, whoosh, chime, grow) | `bytedance-seed/seed-audio-1-0`: **one** 30 s job holding all four (it is billed per second), then split | — | `public/audio/{tap,whoosh,chime,grow}.mp3` | ≤ 16 KB each | P2 |
| A17 | Social image for `/` | Crop of the plate. The title is set by `next/og` | — | runtime | — | P3 |
| A18 | Card video loops | Seedance 2.0 mini, 480p, 5 s | room art | — | Skip unless everything else is done | P3 |
| A19 | **Rooftop emblem kit** ×24: rocket, video camera, dumbbell, coffee cup, stacked books, paintbrush, microphone, gear, leaf, shopping bag, rising bar chart, globe, guitar, game controller, camera lens, shield, light bulb, chef's hat, paper plane, heart, trophy, laptop, film reel, megaphone | Flash, 1:1, 1K | A01 (light and camera) | `public/library/emblems/<id>.*` (256) | AVIF ≤ 12 KB | P3 |

Every sprite and tile ships as AVIF plus a WebP fallback, in the widths listed in 6.4, whatever extension a row shows.

**Model fallbacks:**
- If Gemini garbles a logo twice, retry that room once with `openai/gpt-image-2.6-sunburst` (strong at text and logos; max 1536 px; PNG or WebP).
- If that also fails, keep the emblem plus the brand colours on the building. The DOM pin carries the exact logo.
- If Pro keeps failing on composition, try `google/gemini-nano-banana-2.1` (a newer Flash-tier model). Check `skycastle_model_capabilities` for it first, and keep each asset class on one model so the style stays consistent.

### 6.2 Skycastle workflow

0. **Models (checked 5 Dec, 14:50 CET):**
   - Pro and Flash return PNG only, at most 2K (16:9 = 2752×1536, 9:16 = 1536×2752, 1:1 = 2048×2048). 4K has never been observed.
   - `google/lyria-3-clip-preview` makes a 30 s MP3 for $0.04.
   - `bytedance-seed/seed-audio-1-0` makes a 30 s MP3 and is billed per second.
   - If a call is rejected, re-check with `skycastle_list_models` and `skycastle_model_capabilities`.
1. **Generate:**
   - `skycastle_prepare_generation` with kind, model, prompt, params and references `[{path, role}]`. This returns an `operationKey`.
   - `skycastle_submit_generation({operationKey})`.
   - Poll `skycastle_get_job` every 20–30 s. Never resend an unknown submission.
   - `skycastle_download` to `design/raw3/<id>.png`.
2. **Concurrency:** never more than **4 pending jobs**. Submit in waves, ordered by dependency:
   - Wave 1: A01, A03 and A06 together; A05 as soon as A01 is approved (it uses A01's plinth).
   - Wave 2: A07, A08, and the A09 rooms in batches of 4.
   - Wave 3: A13, A15, A16, A10, A11.
3. **Log every job** in `design/ASSETS.md`. Record:

   ```
   id | model | params | refs | prompt version | job id | file | kept/rejected | note
   ```

   `CREDITS.md` summarises it.
4. **Model choice:** use Pro only where fidelity matters (A01, A03, A04c, A04q, A05, A09, A14). Use Flash for variants and the library.
5. **References:**
   - SVG logos must be rasterised to PNG first (`logo-ref.png`, 512 px on white).
   - **Never** use photos of people as references, for example Tommy's `avatar.jpg`.

### 6.3 QC checklist (run on every output before processing)

- Is the camera 2:1 iso, with verticals vertical? Is the light from the upper left?
- Are the footprint, plinth thickness and margins consistent with A01 (side by side on a contact sheet)?
- No people, mannequins, animals or stray text. Logos are correct, or acceptable as emblem only.
- Background is flat magenta, with no magenta on the subject and no shadow on the background outside the plinth.
- The building fits the height cap, and nothing overhangs the plinth.
- **Plate only:**
  - The Commons diamond is free of buildings and roads, and lines up with the guide (`fit-plate.mjs` reports the fit).
  - The plaza diamond is empty.
  - The water and coast follow the guide.
  - The backdrop is muted and carries no signage.
  - If it fails, run one **edit pass** ("clear everything inside the pale-green diamond to lawn…") before regenerating.
- Reject anything that fails. **Two attempts maximum per asset**, then use the fallback.

### 6.4 Processing pipeline

All scripts live in `scripts/` and run with `node scripts/x.mjs`. Node 22.18 runs `.ts` files natively (type stripping), so keep `src/lib/camera.ts` free of imports and it can be unit-tested directly.

| Script | What it does |
|---|---|
| `cutout.mjs` (generalises `process-room.mjs`) | `--key magenta\|green\|white`. Flood-fills the background from the borders. Keys magenta where `r>170 && b>170 && g<110 && \|r−b\|<70` (tune). Suppresses spill on edge pixels (pulls r and b toward g). Removes specks under 64 px. Trims with a 2 px pad. Writes `design/cut3/<id>.png` |
| `measure-art.mjs` | Finds the plinth anchors in the cutout: `left` and `right` are the extreme opaque x (alpha > 128) in the lower 60% of the image; `cornerY` is the mean y of those extreme pixels; `mainframe` is optional (manual, or the default `{x: .62w, y: .70h}`). Writes `design/art-manifest.json` |
| `optimize-sprites.mjs` (replaces `optimize-art.mjs` and `optimize-scenery.mjs`) | Widths per class: room 320, 480 and 960; plaza 640, 960 and 1600; plot and podium 320 and 480; library 320 and 480; emblem 256; template 1024. Writes **both** AVIF (`quality 50, effort 6`) and WebP (`quality 78, alphaQuality 80, effort 6, smartSubsample`) for each width. Writes `src/lib/art-manifest.json` with the base path, `?v=<8-char content hash>`, the widths, w, h, left, right, cornerY and mainframe, plus the sprite part of `public/world/preload.json` |
| `make-guide.mjs` | Section 5.3 |
| `fit-plate.mjs` | Checks that the painted Commons lines up with the guide. Finds the largest lawn-green region near the plate centre, takes its top, right, bottom and left extremes, and least-squares fits an affine transform onto the guide's district corners. Up to ±1.5% scale and 40 px of shift: bake the correction into the plate with sharp `affine` before tiling. More than that: run the A3-fix edit. Manual corner overrides go in `design/world/corners.json` |
| `make-plate.mjs` | From `design/raw3/plate.png`: **L0** is the whole plate at 1376×768 (one file); **L1** is the whole plate at 2752×1536, cut into 4×2 tiles of 688×768. From `design/raw3/centre-hd.png` (A04c, registered): **L2c** covers only the centre area (5.1) at 2752×1536, cut into 4×2 tiles of 688×768; its outer 64 px fade to transparent so it blends into L1. Every file is written as AVIF (q≈45, effort 6) and WebP (q≈66), with a mild `sharpen(0.6)`. Writes `public/world/plate.json` `{w,h,cx,cy,levels:[{id,pxPerUnit,bounds:{x0,y0,x1,y1},cols,rows}]}` and the plate part of `public/world/preload.json` |
| `register-detail.mjs` (P2) | Aligns a re-rendered crop (A04c, later A04q) to the matching region of the plate: compare both at 1/4 size in grayscale and search offsets of ±24 px (SSD), then match the histogram to the original crop. Writes `design/raw3/centre-hd.png` (and, for A04q, a feather-blended `plate-hd.png`) |
| `encode-audio.mjs` | Uses `skycastle_edit_audio` presets (local ffmpeg) to trim, fade and convert. If those presets don't cover it, use the `ffmpeg-static` devDependency (build-time only; ffmpeg is not on PATH) |
| `contact-sheet.mjs` (exists) | QC sheets in `design/qa/` |
| `check-weight.mjs` v2 | Section 9 |

Prebuild scripts must stay plain `.mjs` and must never import `.ts` files: the BreezeDeploy builder may run a Node version without type stripping. Local-only scripts such as `test-camera.mjs` may import `.ts`.

---

## 7. Engine v2 (Track B)

### 7.1 Architecture

The renderer stays DOM-based, Leaflet-style. One transformed world layer holds the plate tiles and sprites. A separate overlay holds the pins. The HUD sits on top.

| New / changed file | Responsibility |
|---|---|
| `src/lib/camera.ts` | Pure maths, no imports: `Cam`, `View`, `Bounds`, `zMin()`, `clampHard()`, `clampSoft()`, `stepInertia()`, `zoomAround()`, `flyTween()`, `easeInOutCubic()` |
| `src/lib/plate.ts` | Reads `plate.json`; `visibleTiles(cam, view, level)`; `pickLevel(z, dpr, tier)` |
| `src/lib/depth.ts` | `depthKey(cells, layer)` |
| `src/lib/perf.ts` | `tier()`: `low` if `(pointer: coarse)`, or `deviceMemory ≤ 4`, or `hardwareConcurrency ≤ 4`, or "Save-Data"; otherwise `high`. `imageExt()`: decodes a 1-pixel AVIF data URI once and returns `avif` or `webp` |
| `src/lib/iso.ts` | Keeps `cellCenter`, `cellCorners`, `diamond`, `placeArt`, `towerLevels`, `VOTES_PER_LEVEL`. Renames `FILL` to `ROOM_FILL`, and sets it and `PLAZA_FILL` (5.1). Deletes `WORLD`, `worldCells`, `MAX_ZOOM`, `clampCam`, `cellHash` |
| `src/lib/art-manifest.json` | Generated by `optimize-sprites.mjs` |
| `src/components/world/World.tsx` | Orchestrator. Replaces `src/components/World.tsx` |
| `Stage.tsx` | Pointer, wheel, keyboard and the single rAF loop. Writes transforms through refs |
| `PlateLayer.tsx` | L0 always, plus L1/L2 tiles that fade in |
| `SpriteLayer.tsx` | Plaza, rooms, plots and podiums. Memoised: changes only on rooms, hover, focus or the LOD bucket |
| `BeaconLayer.tsx` | Beam, halo, ring text and click target |
| `PinLayer.tsx` | Overlay pins and labels, positioned in the same rAF |
| `RoomCard.tsx`, `Dock.tsx`, `Hud.tsx`, `Controls.tsx` | UI |
| `sound.ts` | Lazy audio and SFX |
| `world.module.css` | Split by component; old classes deleted |
| `ProfileCard.tsx` | Same content, restyled to the v2 tokens; adds "‹ World map" on phones |

**Data changes:**

- `RoomArt` gains:
  - `base?: string` and `widths?: number[]`, for example `/rooms/vestige` with `[320, 480, 960]`. The client builds `${base}-${w}.${ext}?v=…`. Member uploads use the same shape;
  - `mainframe?: {x:number;y:number}` — in art pixels;
  - `interior?: string` — base path of the A14 cutaway, if there is one.
- `Profile.logo` now points to `mark.webp`.
- `SEED_VERSION = 5`. `ART` comes from `art-manifest.json`.

**React state vs refs:**

- **Refs** (never React state) for the camera, pointers, inertia, tweens and the visible-tile set.
- **React state** only for `hover`, `focus`, `card`, `profile`, `lodBucket`, the visible-tile list (throttled to ≤ 4 updates/s), `sound` and `toast`.

**Per frame**, in one rAF:
1. Integrate (inertia, tween, zoom easing).
2. Clamp.
3. `world.style.transform = translate3d(..) scale(z)`.
4. Update pin transforms.
5. Hit-test if the pointer moved (coalesced).
6. Check LOD (every 150 ms).

### 7.2 Camera spec

| Item | Value |
|---|---|
| Transform | `translate3d(v.w/2, v.h/2, 0) scale(z) translate3d(−x, −y, 0)`, with `will-change: transform` on the world layer only |
| Min zoom | `zMin = max(v.w/(W − 2·EDGE), v.h/(H − 2·EDGE), tierMin)`; `tierMin` = 0.26 on desktop, 0.20 on phone. Cover-fit always wins, so the plate fills the stage at every size. z never goes below `zMin`, not even mid-pinch |
| Max zoom | 1.2 on desktop, 1.0 on phone. Rooms stay sharp (960 px art); the ground turns slightly soft, which reads as tilt-shift depth of field. Lower it if the ground looks muddy |
| Default | Centre (0, 180 − 0.08·v.h/z), which puts the plaza centre at 58% of the height. `z = clamp(v.w/2400, 0.42, 0.62)` on desktop; 0.32 on phone landscape; 0.30 on phone portrait; never below `zMin`. Tune these until D2 passes at every test size |
| Hard clamp | `\|x−cx\| ≤ W/2 − EDGE − v.w/(2z)`, `\|y−cy\| ≤ H/2 − EDGE − v.h/(2z)` (0 if negative) |
| Rubber band | While dragging past the bounds, show `overshoot × 0.35`, capped at `min(40 px, EDGE·z)` so it never leaves the plate. On release, spring back with τ = 120 ms |
| Drag | 1:1. Velocity comes from the last 80 ms of samples. Inertia `v *= exp(−dt/325ms)`; stop below 0.02 px/ms |
| Wheel | `zt *= exp(−deltaY·0.0018)` (×3 for `ctrlKey` trackpad pinch). Ease in log space with τ = 90 ms. Anchored at the cursor |
| Pinch | Zoom about the moving midpoint while panning by the midpoint's delta |
| Double-click / double-tap | ×1.6 at that point, 300 ms ease |
| Buttons + / − | ×1.35, 280 ms ease about the screen centre |
| Fly-to | `T = clamp(500 + d_px·0.4, 600, 1200)` ms, easeInOutCubic; z in log space. If d > 1.2 viewports, "hop": `z·(1 − hop·sin(πt))` with hop ≤ 0.25. With a card open, offset the target x by `+cardW/2/z` so the room is centred in the free area |
| Arrival (first visit only) | Start at `zMin`, centred. After L0 has decoded, fly to the default view over 1600 ms. Skip it for `/p/slug`, return visits (sessionStorage) and reduced motion |
| Keyboard | Arrows/WASD pan, + / − zoom, Esc (closes profile → card → focus), Tab/Shift-Tab cycles rooms (focus flies), Enter opens the profile |

**Unit test:** `scripts/test-camera.mjs` imports `src/lib/camera.ts` and fuzzes 300 states per viewport (D1).

### 7.3 Plate LOD tiles

| Level | Covers | px per world unit | Files |
|---|---|---|---|
| L0 | Whole plate (6400 × H units) | 0.215 | 1 |
| L1 | Whole plate, tiles of 1600 × H/2 units | 0.43 | 8 |
| L2c | Centre area only (5.1), tiles of 1000 × 1116 units | 0.688 | 8 |
| L2 (optional, A04q) | Whole plate, tiles of 800 × H/4 units | 0.86 | 32 |

- **L0** is always mounted and never unmounted. It is the base under everything.
- **Need:** `need = z · dpr` on the high tier; `need = z · min(dpr, 1.5)` on the low tier.
- **Level choice:** use the coarsest level with `pxPerUnit ≥ 0.8 · need`. Outside the L2c area, use L1 instead.
- **Loading:** load only tiles that intersect the viewport. On the high tier, also prefetch tiles within a 15% margin during idle time (`requestIdleCallback`). Use `new Image(); src; await decode()` before mounting, then fade in over 200 ms. Keep loaded tiles mounted.
- **Seams:** draw each tile 1 unit larger than its slot to avoid hairline gaps.
- **Phones (low tier):** L1 loads after the arrival animation ends; L2c only when zoomed in past about z 0.5.

### 7.4 Sprites, depth, hit testing

- **Placement:** `placeArt(art, cellCenter.x, cellCenter.y − levels·LEVEL_H, cells, fill)`.
  - Podiums stack under raised rooms. Level *i* sits at `y − i·LEVEL_H`, with depth +2.
- **Open plots:** sprites on `openCells` inside the district. The variant is chosen so neighbours differ (hash, then a shuffle against neighbours).
- **Image source:** pick the smallest width `w` with `w ≥ 0.9 · z · dpr · spanUnits`, where `spanUnits` is the sprite's width in world units. On the low tier, cap it at 480 unless the room is focused. Swap the `src` only after the new image has decoded. In practice that means 480 at the desktop default, 960 when zoomed in on a retina screen, and 320 on phones.
- **Hit testing:**
  - Keep the alpha masks (192 px wide), and add them for the plaza and plots.
  - Test front to back by depth. Podium bands count as the room.
  - Pins and UI receive DOM events first.
- **Cursor:** `grab` / `grabbing`, or `pointer` over a hit.

### 7.5 Hover, focus and occluder fade

| State | Behaviour |
|---|---|
| **Hover** (desktop) or **press** (touch, brief p15) | Lift `translateY(−8 world units)` over 160 ms ease-out (brief: "lifts slightly"). Glow is a single-element `filter: drop-shadow(0 0 10px var(--accent))`. On the low tier, use an opacity-only rim instead. The pin expands into a label (logo + name + category). Occluder fade (5.4) |
| **Click / release** | Focus. The camera flies (z 1.05 on desktop, 0.8 on phone). The card opens. The **mainframe hotspot** shows: a pulsing ring button at `art.mainframe`. Clicking it opens the full-width profile (brief p14) |
| **Plaza** | Hover brightens the beam. Click opens the Join morph |
| **Plot** | Tooltip "Open plot — your room could be here". Click opens the Join morph |
| **Empty map** | A click closes the card (keeping focus dims nothing) |
| **Esc** | Steps back one level |

### 7.6 The glowing landmark (beacon)

This is our own design: an arch with a light column. It is not a cylinder or dome. It is built in `BeaconLayer`, inside the world layer, with `depth = plaza + 1`.

1. **Beam:** the A06 sprite, anchored at the arch's light well. It is about 1,000 world units tall, with a core no wider than 120 units (a third of a plot).
   - `mix-blend-mode: screen; opacity .72`, with a vertical mask: full strength at the base, about 35% across the band where the back row of rooms stands, then a soft bloom above the city.
   - Animation `beamPulse 4.5s ease-in-out infinite` (scaleX .96↔1.04, opacity .62↔.82).
   - The city shows through it.
   - Vestige at (−1,−1) sits directly behind the plaza, in the beam's path. If it still reads poorly with the mask, move Vestige to the corner cell (2,−1), where it touches NovaFront and DollarVibeClub, and leave (−1,−1) as an open plot. The eight rooms on the plaza's edges stay exactly as in the brief.
2. **Ring:** SVG in an iso frame, `<g transform="scale(1,.5)"><g class="spin">` holding a circle `textPath` that repeats "JOIN VIBE TRIBE · OPEN YOUR ROOM ·".
   - Text is Inter 600, letter-spacing .2em, fill `--screen`, with a thin white halo stroke.
   - `spin` rotates 360° every 48 s.
   - The back half fades through a linear mask, so the front reads as nearer.
   - The text is real DOM text (accessible), and the ring is a button labelled "Join Vibe Tribe".
3. **Halo:** a radial gradient on the plaza floor, `--screen` at 35% to transparent, with `screen` blend. It "breathes" (8 s).
4. **Interaction:** hovering the beacon raises its brightness (+20%). Clicking the beam or ring opens the Join morph and plays the `chime` SFX.
5. **Tribe Center pin:** the label "Tribe Center", set in the serif, with the kicker "10 rooms open" (live count).

### 7.7 Pins and labels (legibility)

- **Layer:** pins live in the overlay, outside the scaled layer, so they stay crisp at any zoom.
- **Anchor:** world point `(room.cx, box.top + 0.04·box.height)`, where `box` is the placed sprite box, which already includes the podium lift. On screen that is `((wx−x)·z + v.w/2, (wy−y)·z + v.h/2)`. The pin head sits 14 px above the anchor on a short stem.
- **Zoom buckets:**

| Bucket | Size and content |
|---|---|
| `z < 0.36` | 12 px accent dot with a white ring |
| `0.36 ≤ z < 0.75` | 38 px white-glass circle holding the 26 px mark, with a 6 px stem |
| `z ≥ 0.75` | The mark plus a name label pill (serif name, mono category). Hover or focus always shows the label |

- **Badges:**
  - "LIVE" for `onAir`: a red dot that blinks, built in CSS.
  - "NEW" for new arrivals.
  - Plots get a small "+" glass dot.
- **Collisions:** in the logo bucket, if two pins overlap by more than 30%, the one with fewer votes drops to a dot. Hover restores it.
- **Motion:** a gentle bob (2 px, 3.6 s, staggered). It pauses while dragging.
- **First-visit hint pill** at top centre: "Drag to explore · every building is a real business — tap one to meet it". It echoes the brief's "Drag to pan" and dismisses on the first interaction (localStorage).

### 7.8 Room card, profile and mainframe

- **Card (focus state):**
  - **Position:** desktop docks it on the right (360 px wide, top 84, bottom 100). Phone landscape uses a right panel of 42vw (min 300 px) that scrolls internally. Phone portrait uses a bottom sheet at 56dvh.
  - **Hero:** `profile.billboard` (the landing screenshot) with a slow CSS pan (12 s alternate), plus a logo pill (mark + name).
  - **Text:** a mono kicker for the category; the name in the serif; the tagline.
  - **Chips:** the dated stat (brief: dated reach), location and price.
  - **Buttons:** **Open profile** (black pill) and **Visit site ↗** (`ctaUrl`, `rel="noopener"`). A × closes it.
- **Profile:** the existing full-width `ProfileCard`, restyled.
  - Brief p14: Copy profile link, ×, About/Work/Contact, country, dated reach, CTA, contact, upvote/downvote.
  - Brief p17: tabs Story / Featured work / Updates.
  - `history.replaceState` to `/p/slug`.
  - **Closing keeps the camera where it was** (brief p14).
- **Mainframe:** an in-world pulsing ring at `art.mainframe`, visible when the room is focused. A tap opens the profile. Accessible name: "Open {name} profile".

### 7.9 HUD, dock, Join morph, menu, tour, sound

| Area | Desktop | Phone landscape |
|---|---|---|
| Top-left | Round glass sound button (animated wave when on) + "Vibe Tribe · World map" wordmark chip | Sound button + iso-mark icon only |
| Top-right | "● N rooms open" pill | Same, compact |
| Bottom-centre dock | Orb button 48 px (recentre/home) · black pill 320×48 "Open your room" · round ≡ 48 px | Orb 40 · pill 220×44 · ≡ 40 |
| Above the dock | Toast "Membership is open · $10 lists your room [Start now]", dismissible | Shown once, auto-hides after 6 s |
| Bottom-right | Control cluster: + above, − below, ◀ ▶ on the sides (tour) | Same at 36 px, inset by the safe area |
| Bottom-left | — (joystick is P3) | — |

- **Join morph:** the pill grows to `min(520px, 92vw)` and reveals ← | email input (16 px font, to avoid iOS zoom) | **Continue**.
  - Enter submits; Esc collapses.
  - Validation errors make the pill shake (CSS).
  - Submit calls `POST /api/auth/join`, then opens the `/join` sheet at the payment step (section 11).
- **Menu:** expands upward into a frosted panel with:
  - How Vibe Tribe works;
  - Your dashboard (signed in);
  - Admin (if admin);
  - Sign in with code;
  - Sound on/off;
  - Credits & licences.
- **Tour:** a fixed order (Vestige → VITAL → NovaFront → DollarVibeClub → B2G → YipLabs → TOMMYYIPXYZ → Hey Quad → CoLateral → breezedeploy), then newer rooms by approval date. Each step flies and opens the card. It wraps around.
- **Sound** (`sound.ts`):
  - Nothing loads until the first tap on the sound button.
  - Music plays at volume .32 with a 1.5 s fade-in and loops seamlessly.
  - SFX: `tap` (UI), `whoosh` (fly-to longer than 1 viewport), `chime` (join/beacon), `grow` (vote raises a level).
  - The preference is stored in localStorage. Never autoplay.

### 7.10 Motion inventory (brief bonus: CSS/SVG)

- Beam pulse.
- Ring text rotation.
- Halo breathing.
- Cloud-shadow drift (A11 sprite, `translate` 120 s loop, `multiply` at .16; high tier only).
- Pin bob.
- LIVE dot blink.
- Hover lift.
- Card hero pan.
- Join pill morph.
- Plot outline marching ants (SVG stroke-dashoffset on the hovered plot only).
- Toast slide.
- Arrival fly-in.

`prefers-reduced-motion` turns off every loop and makes camera moves instant.

### 7.11 Performance rules

- No React re-render during pan or zoom (verify with the React Profiler).
- **The world layer holds at most 120 DOM nodes.** Today it holds 1,546 in the whole document.
- No CSS `filter` or `backdrop-filter` inside the world layer, except on the single hovered element.
- HUD pills use `backdrop-filter` on the high tier only. The low tier gets the solid `--glass-solid`.
- Use `contain: layout paint` on the pins, card and dock. Add `content-visibility: auto` to the profile sections.
- Images get `decoding="async"` and explicit sizes. The first ring and the plaza load with `fetchpriority="high"`; everything else waits until idle.
- Throttle pointermove hit tests to rAF. Wheel listeners use `{ passive: false }` on the stage only.
- **Accessibility and SEO:** render a visually hidden `<nav aria-label="Rooms">` that lists every room as a link to `/p/slug`. It costs almost nothing and gives screen readers and crawlers the whole city.

---

## 8. Phone: landscape first, portrait works

1. **Viewport:**
   - `viewportFit: "cover"` in `layout.tsx`.
   - Use `100dvh`.
   - Pad the HUD with `max(12px, env(safe-area-inset-*))`. Landscape notches sit at the sides.
   - Keep `overscroll-behavior: none` on html/body and `touch-action: none` on the stage.
2. **Gestures:**
   - One finger pans with inertia.
   - Pinch zooms about the midpoint.
   - Double-tap zooms in.
   - Press lifts the block; release flies in and opens the card; tap the mainframe for the profile; "‹ World map" goes back (brief p15).
3. **Layout:** see 7.9.
   - Controls are ≥ 40 px.
   - The card is a right panel. The profile is full-screen with its own scrolling.
   - The page never scrolls.
4. **Portrait** stays fully usable (the brief's mockups are portrait).
   - On first visit, show a dismissible toast: "Turn your phone sideways for the full city ↻". It is not a blocker.
5. **Low tier:**
   - No L2 tiles.
   - 1× room images only.
   - No backdrop-filter, no cloud layer.
   - Pins bob only while idle.
   - 30 fps cap on non-camera animations (`animation-play-state` paused while dragging).
6. **Test on the user's phone (same Wi-Fi):**
   - The dev server already listens on the LAN at **http://192.168.29.62:3000**. DHCP can change the address; check it with `ipconfig`.
   - Add `allowedDevOrigins: ["192.168.29.62"]` to `next.config.ts`, or Next 15 warns about or blocks dev resources from the LAN origin.
   - If the phone can't connect, allow Node.js through Windows Firewall on **Private** networks.
   - **Measure performance on a production build, never on dev:**
     1. Stop dev.
     2. Run `npm run build`.
     3. Run `npx next start -H 0.0.0.0 -p 3100`.
     4. Open http://192.168.29.62:3100.
   - For remote debugging: Android uses `chrome://inspect` over USB.

---

## 9. Weight budget v2

| Group | Rule |
|---|---|
| Any image in `public/` | ≤ 120 KB. WebP, AVIF or SVG only (PNG/JPG/GIF/BMP/TIFF/MP4/MOV/WAV stay banned). Every image exists as AVIF (served when supported) plus a WebP fallback |
| Audio | Music ≤ 120 KB; each SFX ≤ 16 KB; MP3 only; never preloaded |
| **Critical first paint** (L0, plaza, rooms in view, marks, beam) | Desktop ≤ **0.6 MB**; phone ≤ **0.45 MB** |
| **Settled first view** (everything the default camera loads) | Desktop ≤ **1.1 MB**; phone ≤ **0.75 MB** |
| JS | ≤ 170 KB gzipped for the home route. No new runtime dependencies |
| Lazy groups (AVIF) | `world/l2c/` ≤ 0.5 MB; `world/l2/` ≤ 1.9 MB; `library/` ≤ 0.8 MB (24) or 1.6 MB (48); room 960 widths ≤ 0.7 MB |
| Fonts | Inter only (latin subset) |

**Expected numbers, for scale:**
- **Desktop 1440×900, retina:** L0 70 KB + 8 L2c tiles 480 KB + 10 rooms at 480 px 250 KB + plaza 60 KB + plots 60 KB + podium 15 KB + marks 50 KB + beam 20 KB ≈ **1.0 MB**.
- **Phone in landscape:** L0 70 KB + 4 L1 tiles 240 KB + 10 rooms at 320 px 150 KB + plaza 35 KB + plots, podium, marks and beam 125 KB ≈ **0.62 MB**.
- Zero's world texture alone is 3 MB. Bigger desktop screens load more tiles, but are not part of the test sizes.

**`check-weight.mjs` v2:**
- Keep the per-file and format checks.
- Read `public/world/preload.json`, written by `optimize-sprites.mjs` and `make-plate.mjs`. It lists the critical and settled sets (AVIF sizes) for the four test viewports at their default cameras. Fail if any sum exceeds its budget, or if any lazy group goes over its cap.
- Print a table.
- This **replaces the old "public/ ≤ 1.5 MB total" rule.** The folder grows (AVIF and WebP copies, tiles, the library), but what a visitor downloads stays small: about 0.6 MB on a phone and 1 MB on desktop, against about 0.7 MB for today's whole site. This is decision D5 in section 17. Update the memory note once the user agrees.

---

## 10. Member rooms: template and asset library

### 10.1 The template is the plot master

- Every room, whether ours, from the library or a member's, is built **on A01**. So footprint, plinth, camera and light match by construction (brief p7: one footprint, camera angle and lighting).
- Publish `public/template/plot.webp` (1024) and a style reference, `public/template/style.webp`: one finished room, at 1024 px.
- The PDF, MCP and API all hand out the same template, plus this agent prompt, filled in per member:

```
Use the attached empty plot as your canvas at its original size and keep it exactly: same
footprint, plinth, camera and light. Build {business} on it: {what you do}, with a rooftop
emblem of {signature object} and your logo as a large sign on the front-left upper facade.
Floor edges run 2 px across for every 1 px up. Light from the upper left. Add a mainframe:
a large glowing screen on the front-right ground floor. Keep a 3% clear margin inside the
plot edges; nothing overhangs; no taller than 0.9× the plot width. No people. Export a
transparent PNG (at least 1024 px wide).
```

### 10.2 Archetype library

This is the fallback for members without art. Prompts follow Appendix A9. Each archetype has a blank sign panel and a neutral palette. Phase P3 makes the **first 12** (the first 12 rows below), P4 makes the other 12, and P5 adds a darker-materials "B" variant of each if there is time.

| id | Category | Signature features |
|---|---|---|
| creator-studio | YouTube / streaming | glowing monitor wall, camera crane, ring lights, ON AIR lamp, rooftop satellite dish |
| devtools | Developer tools / SaaS | glass-and-steel office, server racks behind smoked glass, rooftop solar + antenna |
| ai-lab | AI product / research | white lab pavilion, frosted glass dome, cooling units, cyan light lines |
| design-studio | Design studio | tall gallery windows, drafting tables, abstract courtyard sculpture |
| agency | Marketing / web agency | brick-and-glass loft, rooftop terrace, large blank billboard frame |
| fitness | Gym / fitness | charcoal gym, glass front, weight racks, rooftop running track |
| cafe | Café / bakery | corner café, striped awning, empty outdoor tables, roaster chimney |
| restaurant | Restaurant / food | bistro with pergola terrace, warm string lights, herb boxes |
| retail | Shop / retail brand | boutique, large display windows with shoes and bags on shelves, canopy |
| commerce | E-commerce / logistics | small fulfilment depot, loading bay, stacked parcels, empty delivery van |
| fintech | Finance / fintech | sleek dark-glass office, gold trims, blank ticker screen band |
| education | Courses / education | small campus hall with columns, library windows, lawn with benches |
| wellness | Health / wellness | calm white clinic-spa, rounded corners, light wood, plants, small pool |
| music | Music / podcast | recording studio, acoustic panels, vinyl-disc rooftop canopy, ON AIR lamp |
| games | Game studio | playful stacked blocks, arcade-lit windows, rooftop sign frame |
| photo-film | Photography / film | studio skylights, softboxes, red darkroom window |
| consulting | Consulting / legal | classic stone townhouse, brass details, tidy front garden |
| architecture | Architecture / real estate | model-making studio with a big architectural model behind glass |
| travel | Travel / hospitality | boutique hotel corner, pool deck, parasols, empty loungers |
| fashion | Fashion / beauty | atelier, arched windows, fabric rolls, pastel-neutral facade |
| hardware | Hardware / robotics | workshop, roll-up doors, robotic arm, rooftop drone pad |
| community | Community / club | clubhouse around a small courtyard, lanterns, benches |
| green | Nonprofit / climate | timber pavilion, green roof, solar panels, rain garden |
| productivity | Productivity tools | calm co-working studio, plants, long desks, small clock tower |

**Personalisation at runtime** (no generation needed):
- The pin shows the member's logo.
- Their accent colour drives the glow, the pin ring and the card accents.
- **Should have:** project the logo onto each archetype's sign panel with a CSS `matrix3d` homography. This needs four measured corners per archetype in `library.json`.
- **Nice to have:** a rooftop emblem from the A19 kit (rocket, camera, coffee cup …) placed at the archetype's measured `roofAnchor`. 24 archetypes × 24 emblems give 576 combinations, so even library rooms say what the business does.
- Each archetype's `mainframe` point is measured once.

**`library.json`:**

```
{ id, category, base, widths, left, right, cornerY, mainframe, signQuad?, roofAnchor? }
```

The join flow and the MCP tool `list_room_styles` both read it.

---

## 11. Required flows (the four checks)

**Time box: 18:30–21:30 CET.**

The brief requires all four checks to work, each producing a private draft. Visitors only ever see the last approved version. Keep the UI in the v2 style (sheets over the world, glass and black pills). Keep it minimal.

### 11.1 Data

Use the existing store with these collections:

| Collection | Fields |
|---|---|
| `users` | `{id, email, name, role: member\|admin, listingPaidAt, createdAt}` |
| `apikeys` | `{id, userId, prefix, sha256, createdAt, lastUsedAt, revokedAt}` |
| `rooms` | Existing. One room per member. `draft` gains `revisions: [{source: mcp\|api\|pdf\|upload, at}]` |
| `votes` | `{id: roomId:userId, value: 1\|-1}` |
| `images` | Existing |

- **Session:** an HttpOnly `vt_uid` cookie holding `uid.hmac(SESSION_SECRET)`, `SameSite=Lax`, Secure in production.

### 11.2 Pages

| Page | What it does |
|---|---|
| `/join` (sheet) | Steps: 1) account (name + email; simulated membership); 2) **"List your room — $10 one-time (test mode, no card)"** button (never collect card details); 3) choose a route: MCP, API key, or PDF + PNG |
| `/login` | Email + access code. `VT_MEMBER_CODE` and `VT_ADMIN_CODE` come from env and are shared in the submission note, not in the public README |
| `/dashboard` | Draft status. One tick per route (MCP ✓ API ✓ PDF ✓ PNG ✓) with timestamps. A route shows "Waiting for your agent…" until the server receives a real, authenticated call; clicking never ticks it (brief p6: unlock after a real connection). Profile form (brief p17 questions: story, audience, problem, price, location, dated count, featured work, contact). Art (upload, or choose an archetype). **Preview** on desktop 1280×800 and phone 844×390 / 390×844 (scaled iframes of `/preview/[roomId]`). Submit for review |
| `/preview/[roomId]` | Owner and admin only. The World with the draft room on its proposed cell, profile open |
| `/admin` | Queue (pending first) with the preview iframe, open-cell picker (default: nearest to the plaza inside the district), **Approve** (sets gx/gy, `live = draft`, approvedAt), **Send back** with a note. Edits re-enter review; visitors keep the last approved version |

### 11.3 APIs

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/join`, `POST /api/auth/code`, `POST /api/auth/logout`, `POST /api/pay` (simulated) | Accounts and the simulated payment |
| `POST /api/keys` | Returns `vt_` + 32 random base62 characters, **shown once** |
| `GET /api/keys`, `DELETE /api/keys/[id]` | List and revoke keys |
| `GET /api/v1/me`, `GET /api/v1/brief`, `GET`/`PUT /api/v1/draft`, `POST /api/v1/draft/art`, `POST /api/v1/draft/submit` | REST with Bearer auth. The brief endpoint returns JSON: template URLs, rules, questions and the filled prompt. Art accepts a PNG body, or JSON `{url\|base64, mainframe?}` |
| `GET /api/brief.pdf` | Signed in. Built with pdf-lib: page 1 steps; page 2 the template at its original size plus the art rules; page 3 the questionnaire; a QR code to `/dashboard`. **Creates or updates the draft** (source `pdf`) |
| `POST /api/upload` | Multipart transparent PNG. Validated (11.5), converted to WebP, stored. Creates or updates the draft (source `upload`) |
| `POST /api/rooms/[slug]/vote` | `{value: 1\|-1\|0}`. One vote per member, changeable. Returns `{votes, levels, changed}`. The client shows the toast from brief p16 when the level changes |
| `/api/img/[id]` | Images from the store, with an immutable cache |

### 11.4 MCP server (`/api/mcp`)

- **Transport:** stateless Streamable HTTP with JSON responses (no SSE). `GET` returns 405.
- **Auth:** `Authorization: Bearer vt_…`. A missing or bad key gets a 401 with a JSON-RPC error that says how to create a key. Serve no `/.well-known/oauth-*` metadata, so clients don't start an OAuth flow.
- **Protocol:** handle JSON-RPC `initialize` (echo a supported `protocolVersion`, `capabilities: {tools:{}}`, `serverInfo {name:"vibe-tribe"}`), `notifications/initialized`, `ping`, `tools/list` and `tools/call`.
  - Implement it directly in the route handler with zod (about 150 lines). This is more reliable in Next route handlers than the SDK's Node transport. The SDK stays available if a web-standard transport fits.
- **Tools.** Each one creates the private draft if it is missing (source `mcp`):

| Tool | Purpose |
|---|---|
| `get_room_brief` | Template, style reference, rules, questions, filled prompt |
| `list_room_styles` | Archetypes |
| `save_profile` | Profile fields |
| `upload_room_art` | `{png_base64 \| url, mainframe?}` |
| `choose_room_style` | `{style_id}` |
| `submit_for_review` | — |
| `get_status` | — |

- **README connection snippets.** Verify each CLI's current syntax at implementation time:
  - Claude Code: `claude mcp add --transport http vibe-tribe https://dvc-build.apps.breezedeploy.dev/api/mcp --header "Authorization: Bearer $VT_KEY"`
  - Gemini CLI: `mcpServers.vibe-tribe = { httpUrl, headers }`
  - Codex: its streamable-HTTP config, or `npx mcp-remote <url> --header "Authorization: Bearer $VT_KEY"`.

### 11.5 PNG validation (upload, API and MCP)

**Hard errors:**
- not a PNG signature;
- over 8 MB;
- width or height outside 512–4096;
- no alpha channel;
- less than 25% transparent pixels;
- any 16×16 corner not fully transparent;
- the opaque bounding box touching the image edge (brief: "keep edges clear").

**Soft warnings:**
- the left and right plinth extremes differ in y by more than 6% of the height (footprint is not iso-level);
- the aspect ratio is outside 0.7–1.4.

**Then:** `measure-art` anchors (the same algorithm as 6.4, run server-side with sharp), WebP at 480 and 960, stored, and `RoomArt` set.

### 11.6 Acceptance (do these as a judge would)

1. A fresh browser: Join → pay $10 (simulated) → dashboard.
2. Create an API key. `curl` `PUT /api/v1/draft` → the API tick appears and a private draft exists.
3. Claude Code `claude mcp add …` → `get_room_brief`, `save_profile`, `upload_room_art` → the MCP tick appears.
4. Download the PDF → the PDF tick appears. Upload a transparent PNG → the PNG tick appears. A JPEG or a PNG with a solid background is rejected with a clear message.
5. Preview on both devices → Submit.
6. Sign in as admin → approve onto an open cell → the room appears on the map, attached to an open edge.
7. Send back with a note → the owner sees the note, edits and resubmits → visitors still see the old approved version until it is approved again.
8. Vote: 9 → 10 net votes raises the room one podium storey, shows the toast and plays the `grow` SFX. Back to 9 lowers it.

---

## 12. Brief compliance checklist

| Brief | Requirement | Where |
|---|---|---|
| p2, p4 | Tribe Center first (the arch is the first landmark); full-screen canvas; rooms grow outward from shared edges; the page never scrolls | 5.1, 5.4, 7.6, `openCells` + `inDistrict` |
| p5 | Ten brands, URLs and icons | 4.1 emblems, A09, seed |
| p6 | Three routes; unlock after a real connection; simulated membership + $10; four checks each make a private draft; any MCP agent | 11 |
| p7 | One footprint, camera angle and lighting for every room | A01 plot master, 10.1 |
| p8 | Agent art brief: original-size template, 2:1, light upper-left, play sign/camera/mainframe, edges clear, transparent PNG; motion bonus in CSS/SVG | 10.1, 11.5, 7.10 |
| p9 | Owner preview on both devices; admin approves or sends back with a note; edits re-reviewed; visitors see the last approved version | 11.2 |
| p10 | Square map layout; eight rooms touch the plaza; "World map / N active / Drag to pan / − +" UI | seed grid, 7.9 |
| p13 | Hover lifts slightly + name; click moves closer; drag pans; viewport fixed | 7.5, 7.2 |
| p14 | Mainframe → full-width profile (copy link, ×, About/Work/Contact, country, dated reach, CTA, contact, votes); close returns to the same spot | 7.8 |
| p15 | Swipe/pinch; press lifts; release enters; tap mainframe; "‹ World map" | 8.2 |
| p16 | One vote per member, changeable; net sets height; every 10 adds a tile; toast; back to 9 lowers it | A08 podium, 11.3 |
| p17 | Profile content and tabs Story / Featured work / Updates; questionnaire | 7.8, 11.2 |
| p18 | `/p/slug` opens without sign-in, centred on the room with the profile open; stable link | keep `/p/[slug]` |
| p20 | Live demo + repo + setup/deploy steps; Tommy and judges get member and admin access; all three routes + approval; ten seeded brands; desktop and phone share-link round trip | 11, 15 |
| p21 | Make it your own; pass all four checks | whole plan |

---

## 13. Phases, timeline, gates and cut lines

| Phase | CET (IST) | Track A — Skycastle | Track B — code | Gate |
|---|---|---|---|---|
| P0 | 14:45–15:00 (19:15–19:30) | Rasterise logo refs (A12) | Branch `world-v2`; `make-guide.mjs` → review `guide.png`; script stubs | The guide looks right |
| P1 | 15:00–16:30 (19:30–21:00) | A01 → A03 plate (plus one edit pass if needed) → A05 plaza; A06 beam; A07 plots; A08 podium | `camera.ts` + `test-camera`; Stage (refs, rAF, inertia, clamp, rubber band, wheel, pinch); PlateLayer (L0/L1); SpriteLayer with the depth keys; hit tests; delete the scenery/SVG/mega/billboard code | The plate fills the frame; D1 passes; the current rooms render on the plate |
| P2 | 16:30–17:45 (21:00–22:15) | A09 ten rooms in 3 waves (+ fallbacks); A04c centre detail; A12 marks | Pins; beacon; card; dock + Join morph; menu; tour; HUD; mainframe hotspot; occluder fade; restyled profile; L2c tiles | D2, D3, D4, D5 pass on desktop |
| P3 | 17:45–18:30 (22:15–23:00) | A13 wave 1 (12 archetypes); A15/A16 audio | Phone landscape and portrait; perf tier; safe areas; LAN test on a production build; sound | D6, D7, D9 pass. **Ask the user** about a milestone deploy |
| P4 | 18:30–21:30 (23:00–02:00) | A13 wave 2; A10 orb; A11 clouds | Section 11 complete | 11.6 passes end to end locally |
| P5 | 21:30–22:45 (02:00–03:15) | A14 interiors, A19 emblems, A04q, only if everything above is green | Library wiring (`library.json`, style picker); polish; README; CREDITS; `ASSETS.md` | `npm run build` passes |
| P6 | 22:45–23:45 (03:15–04:15) | — | Final QA (section 14); deploy **with the user's OK**; submission text | Live: the share-link round trip on desktop and phone |
| Buffer | 23:45–24:00 (04:15–04:30) | | | |

**Hard gate:** P4 starts at **18:30 CET (23:00 IST)** no matter what. Unfinished world work moves to P5 or gets cut. Eligibility beats polish.

**Cut in this order:**
1. A18 videos
2. A04q outer detail pass
3. Joystick
4. Archetype B variants
5. A19 emblem kit
6. Sign-panel logo projection
7. A11 clouds
8. A10 orb (fall back to a CSS gradient)
9. A14 interior cross-fade
10. Arrival animation
11. A15/A16 audio
12. Archetype wave 2
13. A04c centre detail (then lower max zoom to 0.9)

**Never cut:**
- the four checks;
- admin approval;
- `/p/slug`;
- hover lift + name and the mainframe;
- phone usability;
- no white canvas;
- the hidden-office fix;
- pins and logos;
- the weight gate.

---

## 14. QA plan

### 14.1 Dev-only helpers (`window.__vt`, stripped in production)

| Helper | What it reports |
|---|---|
| `__vt.occlusion()` | For each room, the share of its opaque mask pixels (sampled on a 48×48 grid) **not** covered by any later-drawn opaque sprite or HUD rect, at the current camera (D2) |
| `__vt.camFuzz(300)` | Random zoom in [zMin, zMax] and random pan, including far out of bounds and mid-drag overshoot. Asserts the viewport stays inside the plate at every step, and inside the plate minus `EDGE` once settled (D1). Also run `scripts/test-camera.mjs` in Node for four viewport sizes |
| `__vt.repeats()` | Image URL counts in the world layer (D4) |
| `__vt.bytes()` | Sums `transferSize` from `performance.getEntriesByType('resource')`, grouped by type, since load (D6) |
| `__vt.fps(5)` | Auto-pans in a figure eight for 5 s and samples rAF deltas (D7). Confirm with the Performance panel and the React Profiler (0 commits while dragging) |

### 14.2 Manual run (desktop 1440×900 and 1920×1080; phone 844×390 and 390×844)

1. Cold load: the frame shows, then the arrival animation.
2. Pan to every edge and zoom fully in and out: there is never canvas outside the painting.
3. Hover each room: it lifts, glows, and the label appears; nothing is hidden.
4. Click a room: the camera flies, the card opens, the mainframe pulses → profile → close → same spot.
5. Run the tour ◀ ▶ all the way round.
6. Click the beacon and the plot, then the Join morph → `/join`.
7. Open `/p/vestige` directly → centred with the profile open → close → map.
8. Toggle sound: music fades in and the SFX play.
9. Turn on reduced motion: the loops stop.
10. On the phone: press, release, tap the mainframe; "‹ World map"; rotate the phone; safe areas.

**Screenshots** of each, saved to `design/qa/` for the README.

---

## 15. Handover and deploy

- **README:**
  - What it is and the live URL.
  - Setup: Node 20+, `npm i`, `npm run dev`.
  - Env: `DATABASE_URL` (optional; there is a memory fallback), `SESSION_SECRET`, `VT_MEMBER_CODE`, `VT_ADMIN_CODE`.
  - Build: stop dev, then `npm run build && npm start`.
  - Deploy: BreezeDeploy from `main`.
  - The three routes, with `curl` and MCP snippets.
  - The asset pipeline: the scripts plus `design/ASSETS.md`.
  - The weight budget, and how to test on a phone.
- **CREDITS.md:**
  - Every Skycastle model used, per asset class.
  - Brand marks belong to their owners and appear only on their own room.
  - Inter (OFL).
  - Libraries and their licences (Next MIT, sharp Apache-2.0, pdf-lib MIT, qrcode MIT, pg MIT, zod MIT, MCP SDK MIT).
- **Deploy:**
  - Only after the user says yes.
  - Merge `world-v2` → `main` with the user's OK, then BreezeDeploy `deploy_from_git` and set the env vars.
  - Final deploy no later than 23:30 CET.
- **Submission:** live link, repo link, test access codes (in the form, not the repo), and one paragraph on the world and the three routes.

---

## 16. Risks

| Risk | Mitigation |
|---|---|
| The plate model ignores the guide, for example building inside the Commons | One edit pass ("clear the pale-green diamond to lawn") → one regeneration → otherwise mask the Commons with a lawn crop from the plate itself |
| The plate looks soft when zoomed in | A04c re-renders the centre at 1.6× the detail; tilt-shift tolerates the rest; lower max zoom if needed |
| Plate and rooms don't match in light or colour | Pass the plate as an extra style reference for A09. Grade the rooms in sharp (`modulate`, light gamma) toward the plate |
| Logos garbled | Retry once with GPT Image 2.6 Sunburst → otherwise emblem only; the DOM pin carries the exact logo |
| Magenta spill or fringes | Spill suppression in `cutout.mjs`; check on a dark and a light background in a contact sheet |
| Phone jank on pinch | Low tier: L1 only, 1× rooms, no filters; prove it on a production build over LAN. Fallback: draw the plate in a `<canvas>` (Canvas2D) while keeping DOM sprites |
| Time | The gates and cut list in section 13; generation runs in the background while coding |
| Judges expect a "blank canvas" (p2) | The painted land *is* the canvas. Growth is still visible through the open plots; p21 says "make it your own" |
| Brand trademark use | Demo brands supplied by the brief; marks only on their own rooms; credited |

---

## 17. Decisions (defaults chosen; the user can override)

| # | Decision | Default |
|---|---|---|
| D1 | Renderer | DOM, Leaflet-style tiles. **No three.js.** Zero's look is one image; three.js would add about 130 KB gzipped of JS and a rewrite |
| D2 | Brand pole billboards and the mega sign | **Removed.** Logos move onto buildings and pins; landing screenshots move into the room card |
| D3 | Backdrop | A painted, muted, non-interactive city plus nature around a 10×10 member district |
| D4 | Plinths | Thin, so rooms sit on the land. Votes add podium storeys (the brief's "tiles") |
| D5 | Weight metric | Settled first view ≤ 1.1 MB on desktop and ≤ 0.75 MB on phone (AVIF first); per-file ≤ 120 KB; capped lazy groups. Replaces "public/ ≤ 1.5 MB total" |
| D6 | Fonts | Inter only, plus system serif and system mono. No new font files |
| D7 | Audio | Muted by default; nothing loads until the sound button is tapped |
| D8 | Drafts | One room per member. Each route creates the draft or adds a revision; the dashboard shows one tick per route |
| D9 | Chroma key | Magenta (#FF00FF) for every sprite |
| D10 | Test access | Codes come from env and are shared in the submission, not in the public README |
| D11 | What code may draw | Only UI (HUD, pins, cards, dock) and light/motion overlays (beam pulse, rotating ring text, halo, outlines). Every piece of the world itself, from ground, roads and water to buildings, signs and props, is Skycastle art |
| D12 | Room look | Closed buildings with rooftop emblems and facade logos (legible, like Zero). The mainframe is a glowing screen on the facade. The optional A14 cutaway cross-fades in on focus, closest to the brief's "rooms" |

---

## Appendix A — Prompts

Every image prompt starts with STYLE (4.2), except A6, A11 and the audio. Every sprite ends with BACKGROUND (4.2). The reference order matters: refer to them as "image 1/2/3".

**A1 · Plot master** — Pro, 1:1, 2K. Ref 1: `design/raw2/colateral.png` (style).

```
Subject: one EMPTY square building plot for a city of member offices, centred, seen in the
camera of image 1. Its left and right corners sit at about 6% and 94% of the image width; its
front corner at about 78% of the image height. Surface: pale warm-grey concrete paving with a
slim darker kerb and a narrow strip of clipped lawn along the two front edges. It sits on a low
stone plinth whose left and right faces are visible; plinth height is 5% of the plot width.
Perfectly flat and empty: no building, no props, no markings, no text. A very soft, short
contact shadow directly under the plinth only.
```

**A3 · World plate** — Pro, 16:9, 2K. Ref 1: `design/world/guide.png` (layout). Ref 2: `design/raw2/colateral.png` (style).

```
Image 1 is a colour-coded layout of the exact view to paint. It is already drawn in the
isometric camera view, not a top-down map. Paint it as ONE continuous photoreal tilt-shift
miniature of a coastal city in the style and camera of image 2, keeping every coloured region
exactly where it is and the same shape:
- PALE GREEN diamond in the centre = "the Commons": open manicured parkland — soft lawns,
  gentle footpaths along the faint lines, small young trees in loose clusters, low hedges.
  Absolutely no buildings, roads, water or tall trees inside it.
- WHITE diamond inside it = an empty pale stone foundation. Leave it completely flat and empty.
- MID GREY = background city blocks: varied low- and mid-rise offices, apartment blocks, a
  glass campus, a small stadium, a train station with tracks; every building different;
  muted off-white, pale grey and sage; no signage, no logos, no text, no billboards.
- DARK GREY lines = organic tree-lined boulevards with crosswalks and a few parked cars; the
  boulevard ring hugs the Commons.
- BLUE = calm teal water: a river with three stone bridges, a sea with gentle surf, a small
  marina with empty moored boats. SAND = beach with a boardwalk. LIGHT GREEN = parks and
  gardens. DARK GREEN = forested hills with rocky outcrops and a reservoir.
Atmosphere: soft late-morning sun from the upper left; very light haze toward the outer edges;
the centre is the sharpest area. Calm, premium, detailed. Fill the whole frame edge to edge.
```

**A3-fix · Commons clean-up edit** — Pro edit of the plate.

```
Edit image 1. Inside the pale parkland diamond in the centre, remove every building, road and
structure and replace it with manicured lawn, gentle footpaths and small young trees. Keep the
empty white foundation in its middle. Change nothing outside the diamond.
```

**A4c / A4q · Detail pass** — Pro edit, 16:9, 2K.
- **A4c** uses the centre crop (5.1): the 1720×960 px rectangle at (516, 288) of the 2752 plate.
- **A4q** uses quadrant crops with 12% overlap.

```
Image 1 is a crop of a finished city painting. Re-render it at higher resolution with more
fine detail — window mullions, foliage, paving joints, water ripples — while keeping the
composition, every shape and position, the colours and the lighting identical. Do not add,
remove or move anything. No people, no text.
```

**A5 · Plaza v2** — Pro edit, 1:1, 2K. Ref 1: `design/raw2/plaza-lowrise-green.png` (edit). Ref 2: A01 cutout (plinth).

```
Edit image 1 and keep its layout, the arch, trees, fountains and the corner glass pavilions.
Changes: (1) replace the deep cliff-like base with the slim stone plinth and kerb of image 2 —
plinth faces only 5% of the plaza width tall; (2) in the paving at the centre of the arch add a
round light well: a ring of frosted glass glowing soft teal-white (#72C6BD); (3) give the inner
faces of the arch a thin teal light ribbon; (4) keep every element except the arch below one
sixth of the plaza width in height; nothing overhangs the plinth edge. Daylight scene; the glow
is subtle. Replace the background with flat magenta.
```

**A6 · Beam** — Flash, 9:16, 1K. No STYLE.

```
A single tall vertical column of soft light rising from a small bright source at the bottom
centre to the top edge, teal-white (#72C6BD fading to white) with gentle bloom, faint volumetric
haze and a few tiny drifting light motes. Pure black background (#000000); nothing else in the
frame — no stars, no ground, no text.
```

**A7 · Open plots** — Flash edit of A01, 1:1, 1K.

- (a) `Keep the plot exactly. Add four slim survey stakes with small teal ribbons at its corners and a faint chalk outline 6% inside the edges. Nothing else.`
- (b) `Keep the plot exactly. Surround it with low, clean white construction hoarding panels (blank, no text), leaving the front corner open, and place a compact folded tower crane at the back-left corner.`
- (c) `Keep the plot exactly. Show a neatly excavated shallow foundation with timber formwork, pallets of stacked timber and glass panes along the back edge, and a small yellow compact excavator with an empty cab at the right corner.`

**A8 · Podium storey** — Flash edit of A01, 1:1, 1K.

```
Raise the whole plot by one storey: under the paving add a podium floor whose visible left
and right faces are pale stone with a continuous ribbon of softly lit windows. The podium
storey is 10% of the plot width tall. The top paving stays empty and unchanged.
```

**A9 · Brand room** — Pro edit, 1:1, 2K. Ref 1: A01 cutout (footprint). Ref 2: `design/raw2/<slug>.png` (design). Ref 3: `design/brands/<slug>/logo-ref.png` (logo).

```
Build {NAME}'s office on the empty plot of image 1, keeping that plot's exact footprint,
plinth, camera and lighting; nothing overhangs the plot edges; keep a 3% clear margin inside
them. Use the architecture, materials and colours of image 2, but as a complete closed
building with a roof and facades (not a cutaway). No taller than 0.9× the plot width,
including the emblem.
Identity, readable from far away:
- Rooftop emblem: {EMBLEM}, a large sculptural object filling about a third of the roof.
- Logo: reproduce the mark from image 3 as a large illuminated sign facing the viewer on the
  front-left upper facade; keep its shapes and colours exact; if it contains small text, show
  only the symbol.
- Mainframe: a big glowing screen on the front-right facade at ground-floor height showing an
  abstract {ACCENT} interface (no readable text).
{CONCEPT}
Use the brand accent {ACCENT} only on signage, trims and screens; everything else stays in the
shared neutral palette.
```

| slug | {CONCEPT} (from `design/brands/BRANDS.md`) | {EMBLEM} | logo-ref source |
|---|---|---|---|
| breezedeploy | Clean white launch pavilion with a teal glowing seam, slim white wind sails on the roof edge, a seedling garden by the entrance, server racks behind smoked glass | a sleek white-and-teal rocket on a small launch pad | `og.jpg` (crop the mark) |
| colateral | Glass maker-hub whose side wall is a giant canvas of colourful pixel tiles (navy, blue, green, orange, pink, yellow) | a big blue boxy pixel cube-robot statue (Beam Buddy) | `og.png` + `mascots.png` |
| vital | Dark charcoal fitness club with red-orange trim, glass gym floor with racks, a juice-bar corner | a giant chrome and red-orange dumbbell beside a rooftop running track | `icon.webp` |
| novafront | Minimal cream gallery-studio with black frames, big portfolio windows, a curved white ribbon sculpture along the facade | a large presentation board on an easel showing an abstract blue-and-ink layout, with a small blue dot beacon | `logo.svg` |
| dollarvibeclub | Elegant deep-green-and-gold members' clubhouse around a small square with a gold coin fountain, lanterns and benches | a gold isometric cube monument ("DVC Square") | `logo.svg` |
| b2g-pomodoro | Cosy timber-and-glass study retreat with warm lamps, a small meadow and pond | a tomato-red clock tower topped by a big stopwatch face | `og.jpg` |
| tommyyipxyz | Livestream studio with glowing monitor walls, a camera crane and an ON AIR lamp over the door | a giant vintage video camera with a red play-button sign under a straw-hat-shaped canopy | **No ref** (avatar is a person). Describe the emblem only |
| hey-quad | Modern office with a lime-lit reception lobby | a giant glossy black rotary phone with a lime ring | `logo.png` |
| yiplabs | Antwerp brick stepped-gable canal house turned web studio, big monitors inside, teal awning | an open laptop sculpture with a bold W on its screen | `logo.webp` |
| vestige | Dark stone archive museum with classical columns and bronze details beside a small excavation pit of ancient ruins | a monumental bronze classical column | `logo.svg` |

**A9 · Archetype** — Flash edit of A01, 1:1, 1K (2K for the 2× source).

```
Build a {CATEGORY} business on the empty plot of image 1 (keep its exact footprint, plinth,
camera and light; nothing overhangs; 3% clear margin): {FEATURES}. A complete building with a
roof and facades, two to three storeys, no taller than 0.8× the plot width. Leave a blank,
flat, off-white sign panel on the front-left upper facade facing the viewer (a logo is added
later), and a dark glossy mainframe screen on the front-right ground floor with no content.
Neutral palette only — warm white, pale stone, light oak, glass, brushed metal, greenery; no
brand colours, no text, no logos.
```

**A14 · Interior cutaway** — Pro edit, 1:1, 2K. Ref 1: the finished A09 room. Ref 2: `design/raw2/<slug>.png` (interior ideas).

```
Edit image 1 into an architectural-model cutaway: remove the roof and the two walls facing the
viewer so the interior is visible. Keep the exact footprint, plinth, the two back walls, camera
and light. Move the rooftop emblem to a smaller sculpture on the front corner of the plot.
Furnish the interior in the spirit of image 2, with the mainframe as a large glowing screen on
the back-right wall. No people.
```

**A10 · Orb** — Flash, 1:1, 1K.

```
A small glossy sphere of frosted teal glass (#72C6BD) with a softly engraved isometric diamond
mark (two stacked rhombus outlines) on its front, gentle inner glow, soft studio reflections,
centred and filling 80% of the frame.
```

**A11 · Cloud shadows** — Flash, 16:9, 1K. No STYLE.

```
Top-down soft cloud shadows: five or six large, irregular, very soft-edged blobs of mid grey on
a pure white background; heavily blurred edges; no texture, no detail, nothing else.
```

Then convert luminance to alpha, tint `#1b2a33`, and resize to 1600 px.

**A19 · Rooftop emblem** — Flash, 1:1, 1K. Ref 1: A01 cutout (light and camera). One job per emblem.

```
A single {EMBLEM} sculpture made as a rooftop landmark for a miniature office building, seen in
the camera and light of image 1: polished, slightly oversized, clean architectural-model
materials, standing on a small square metal base. Neutral colours (white, brushed metal, light
oak) with one soft accent. Centred, filling 70% of the frame.
```

**A15 · Music** — `google/lyria-3-clip-preview`, 30 s, mp3.

```
Instrumental ambient loop for exploring a calm miniature city at mid-morning: warm analog pads,
soft marimba and glassy bell motifs, light brushed shaker, gentle sub bass, 90 BPM, airy,
optimistic, premium and uncluttered; no vocals, no hard drums, no risers; it ends where it
began so it can loop.
```

Trim to a 24 s loop with a 150 ms crossfade. MP3, 40 kbps, mono.

**A16 · UI sounds** — `bytedance-seed/seed-audio-1-0`, **one** 30 s job (it is billed per second), then split with `skycastle_edit_audio`:

```
Four separate short interface sounds, in this order, each followed by three seconds of
complete silence: (1) a single soft glassy UI tap, very short and clean; (2) a gentle airy
whoosh like a camera gliding over a miniature city; (3) a bright, warm two-note success
chime; (4) a short rising shimmer ending in a soft stone-block thud, as a small building
rises one level. No music, no voices, no background ambience.
```

Target lengths: tap ≤ 0.2 s, whoosh ≤ 0.9 s, chime ≤ 0.8 s, grow ≤ 1.2 s. If one sound comes out wrong, regenerate only that one in its own job. Encode as MP3, 64 kbps, mono, with a 10 ms fade-in/out.

---

## Appendix B — File map

**Create:**
- `docs/world-v2-plan.md` (this file).
- `scripts/{cutout,measure-art,optimize-sprites,make-guide,make-plate,fit-plate,register-detail,encode-audio,test-camera}.mjs`.
- `src/lib/{camera,plate,depth,perf}.ts`.
- `src/lib/art-manifest.json`.
- `src/components/world/{World,Stage,PlateLayer,SpriteLayer,BeaconLayer,PinLayer,RoomCard,Dock,Hud,Controls}.tsx`.
- `src/components/world/sound.ts` and its CSS modules.
- `public/{world,sprites,template,library,audio,ui}/…`.
- `public/brands/<slug>/mark.webp`.
- `design/{raw3,cut3,world,qa}/`.
- `design/ASSETS.md`.
- Section 11 routes and pages: `src/app/{join,login,dashboard,admin,preview/[roomId]}/…`, `src/app/api/{auth,pay,keys,v1,mcp,upload,img,brief.pdf}/…`, `src/lib/{auth,keys,drafts,validate-png,brief-pdf,mcp}.ts`.

**Modify:**
- `src/lib/{iso,rooms,seed,types}.ts`.
- `src/app/{page,layout}.tsx`: add `viewportFit`, keep Inter only.
- `src/app/p/[slug]/page.tsx`: import World from the new path.
- `src/components/ProfileCard.{tsx,module.css}`.
- `src/app/globals.css`: v2 tokens.
- `next.config.ts`: `allowedDevOrigins`; cache headers for the new folders.
- `scripts/check-weight.mjs`: v2.
- `scripts/make-boards.mjs`: output card heroes (720×450, AVIF + WebP) instead of billboard boards.
- `package.json`: scripts; `ffmpeg-static` devDependency only if needed.
- `README.md`, `CREDITS.md`.
- `src/app/api/rooms/[slug]/vote/route.ts`: make it real.

**Delete:**
- `src/lib/scenery.ts`, `public/scenery/`.
- `scripts/optimize-scenery.mjs` and `scripts/optimize-art.mjs` (replaced by `optimize-sprites.mjs`), `scripts/process-room.mjs` (replaced by `cutout.mjs`), `scripts/preview-cutouts.mjs` (replaced by `contact-sheet.mjs`).
- In `src/lib/iso.ts`: `WORLD`, `worldCells`, `MAX_ZOOM`, `clampCam`, `cellHash` (`camera.ts` owns the camera now).
- `src/components/World.tsx` and `World.module.css`, once replaced.

---

## Appendix C — Zero University measurements

Taken 5 Dec 2026 from `performance.getEntriesByType('resource')`. Sizes are the compressed body size.

- **Code:** `main-*.js` 329 KB; `main-*.css` 4 KB; fonts PPSupplySans 24 KB, PPSupplyMono 16 KB, STKBureau-SerifBook 36 KB.
- **World:** `atlases/world.ktx2` **3,081 KB**. Basis transcoder 15 KB JS + 225 KB WASM. Draco decoder 11 KB JS + 55 KB WASM.
- **World extras:** `origami/dog.glb` 53 KB (+ 36 KB AO texture); `ui/company_card_dummy.svg`; card videos Nike 542 KB, ChatGPT 376 KB, Google 440 KB, Spotify 477 KB.
- **Intro (not relevant to us):** hands GLBs 225–377 KB; `human_hands.ktx2` 946 KB; `garden-godrays.ktx2` 674 KB; `texts.ktx2` 528 KB; stage videos 93–293 KB; and more.
- **Audio:** `amb_stage1` 225 KB, `amb_stage2-3` 112 KB, `amb_stage4-5` 328 KB, `amb_stage5` 106 KB; FX 2–75 KB.
- **Around 66 requests in total** by the time the world shows, several MB, most of it intro. Our whole first view is planned at about 1 MB.
