"use client";

// World v6: the painted city in a rounded panel, city to every edge. Tribe Center is a tall glass tower with the
// JOIN VIBE TRIBE ring turning behind it; the ten brand campuses stand big on their painted pads, open plots are
// glowing building sites with a label, and whatever you point at lights up around its base. Clouds part on arrival.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PublicRoom, RoomArt } from "@/lib/types";
import { cellCenter, placeArt, TILE_H, TILE_W, towerLevels } from "@/lib/iso";
import { fitCam, toScreen, toWorld, type Cam, type Limits, type View } from "@/lib/camera";
import { depthKey, LAYER } from "@/lib/depth";
import { plateFor, pickLevel, visibleTiles, type PlateInfo } from "@/lib/plate";
import { currentDistrict, shownPlots } from "@/lib/districts";
import { dprFor, tier as readTier, type Tier } from "@/lib/perf";
import MANIFEST from "@/lib/art-manifest.json";
import JoinRing, { SIGNED_IN_PHRASE, type Ring } from "./JoinRing";
import PlateLayer from "./PlateLayer";
import { Pic, maskSources, maskUrl } from "./Pic";
import { useStage } from "./useStage";
import { BaseGlow, RoomMotion } from "./Motion";
import Shell from "@/components/shell/Shell";
import Sign from "./Sign";
import OUTER from "@/lib/world-outer.json";
import styles from "./world.module.css";

const ART = MANIFEST as Record<string, RoomArt>;
const PLAZA = ART.plaza;
/** Building sites for the open plots, alternated so neighbours differ. */
const SITES = [ART["site-a"], ART["site-b"]].filter(Boolean) as RoomArt[];
/** v7: the camera roams the outer city (A22), a little inside its edges; the detailed plate is its middle. */
// v8: zoomed in past 0.36 the bounds close in on the detailed plate (inside its feathered rim), so the soft outer
// city is only seen from afar
// v10: the far city is only a frame, so the view no longer pulls all the way back to it
// v14: district 2 (a wider plate) lets the camera roam further out, still inside the outer city's edges
const boundsFor = (plate: PlateInfo, district: number) => ({
  w: district >= 2 ? plate.w * 0.97 : OUTER.w * 0.74, h: district >= 2 ? plate.h * 0.94 : OUTER.h * 0.72, cx: OUTER.cx, cy: OUTER.cy,
  // inside the plate's 3% / 5% fade, so a close view is always the full-detail plate
  inner: { w: plate.w * 0.94, h: plate.h * 0.9, cx: plate.cx, cy: plate.cy }, zIn: [0.3, 0.5] as [number, number],
});
/** v10: zoomed in, the view must still reach every whole building, even one standing near the plate's edge. */
function reach(BOUNDS: ReturnType<typeof boundsFor>, boxes: Box[]) {
  const I = BOUNDS.inner, M = 90;
  let l = I.cx - I.w / 2, r = I.cx + I.w / 2, t = I.cy - I.h / 2, b = I.cy + I.h / 2;
  for (const x of boxes) {
    l = Math.min(l, x.left - M); r = Math.max(r, x.left + x.width + M);
    t = Math.min(t, x.top - M); b = Math.max(b, x.top + x.height + M);
  }
  return { ...BOUNDS, inner: { w: r - l, h: b - t, cx: (l + r) / 2, cy: (t + b) / 2 } };
}
/** The plate in world units. */
/** A seeded brand's own building (logo on the roof), if one has been made; other rooms keep their own art. */
const brandArt = (slug: string) => ART[`b-${slug}`] as RoomArt | undefined;
/** Buildings and sites stand on a painted pad of 512 x 256 units (scripts/make-guide.mjs); at this size their plinth covers it. */
const BUILD_CELLS = 1.52;
/** Brand buildings are drawn bigger than their pad (v6), so each one reads at a glance from the whole-city view. */
const BRAND_CELLS = 2.25;

/** Every 10 net votes makes a building 6% bigger, up to 6 steps, growing around its own base. */
const GROW = 0.06;
/** Tribe Center sits on its painted 1280 x 640 foundation (v7: smaller, so its plinth never hangs over the trees). */
const PLAZA_CELLS = 3.8;
// The tower inside the plaza art (design/cut3/tribe-2.png), as fractions of the image: its axis, the height the
// JOIN ring circles at (high, so the whole ring clears the plaza behind the tower), the tower's middle and the dome's oculus.
const TOWER = { cx: 823 / 1648, ring: 0.36, mid: 0.36, oculus: 142 / 1990 };
/** JOIN ring radius as a share of the plaza art's width: about three times the tower's own radius. */
const RING_R = 0.3;
/** Light around a hovered building's base: brand accent, or mint for Tribe Center and the open plots. */
const MINT = "#7dffc4";

type Box = ReturnType<typeof placeArt>;
type Placed = PublicRoom & { box: Box; cx: number; cy: number; levels: number; depth: number };
type Site = { id: string; key: string; cx: number; cy: number; art: RoomArt; box: Box; depth: number };
type Hit = { key: string; art: RoomArt; box: Box; depth: number };

const PLAZA_KEY = "@plaza";
const plotKey = (id: string) => `@plot:${id}`;

// Alpha masks so hover and clicks only hit painted pixels, not the transparent box around them.
const MASK_W = 192;
const masks = new Map<string, { w: number; h: number; a: Uint8ClampedArray } | null>();
function loadMask(art: RoomArt) {
  const url = maskUrl(art);
  if (masks.has(url)) return;
  masks.set(url, null);
  const sources = maskSources(art);
  const img = new Image();
  img.onerror = () => {
    const next = sources.shift();
    if (next) img.src = next;
  };
  img.onload = () => {
    const h = Math.max(1, Math.round((img.height / img.width) * MASK_W));
    const c = document.createElement("canvas");
    c.width = MASK_W;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, MASK_W, h);
    const d = ctx.getImageData(0, 0, MASK_W, h).data;
    const a = new Uint8ClampedArray(MASK_W * h);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    masks.set(url, { w: MASK_W, h, a });
  };
  img.src = sources.shift()!;
}

/** Half sizes of the ground diamond a building of this box stands on (its plinth plus a little light). */
const footprint = (b: Box, art: RoomArt) => {
  const hw = ((art.right - art.left) * b.scale) / 2 + 34;
  return { hw, hh: hw / 2 };
};

// v17: `demo` is the landing page's live city: drag and pinch only. No HUD, nothing opens on a tap, no keyboard,
// the wheel scrolls the page, and it fills its container instead of the window.
export default function World({ rooms, openCells, initialSlug, peek = false, demo = false }: { rooms: PublicRoom[]; openCells: [number, number][]; initialSlug?: string; peek?: boolean; demo?: boolean }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(initialSlug ?? null);
  // v16: project details live in the shell (Browse Projects); `profile` is the slug open there, if any
  const [profile, setProfile] = useState<string | null>(peek ? null : initialSlug ?? null);
  const [signedIn, setSignedIn] = useState(false);
  const [votes, setVotes] = useState<Record<string, number>>(() => Object.fromEntries(rooms.map((r) => [r.slug, r.votes])));
  const [toast, setToast] = useState<string | null>(null);
  // v14: a vote that changes a building's size plays a grow (or shrink) pulse once the profile closes and it is in view
  const [pulse, setPulse] = useState<{ slug: string; dir: 1 | -1 } | null>(null);
  const pendingPulse = useRef<{ slug: string; dir: 1 | -1 } | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);
  const [baseReady, setBaseReady] = useState(false);
  const [towerReady, setTowerReady] = useState(false);
  const onTowerLoad = useCallback(() => setTowerReady(true), []);
  const [need, setNeed] = useState(0.6); // screen px per world unit worth loading art for; only grows
  const tierRef = useRef<Tier>("high");
  const [hi, setHi] = useState(false); // high-tier extras (grain), decided after mount
  const [reveal, setReveal] = useState(false);
  // v14: newly approved rooms this visitor has not seen yet build themselves once (slug -> start delay in ms)
  const [arriving, setArriving] = useState<Record<string, number>>({});

  // ---------- what is in the world ----------
  // v15: the city shows the smallest district that fits every room and still has a free plot (lib/districts.ts);
  // every free plot of that district shows, unlabeled
  const district = currentDistrict(rooms.map((r) => [r.gx, r.gy]), openCells);
  const plate = plateFor(district);
  const placed: Placed[] = useMemo(
    () =>
      rooms.map((r) => {
        const c = cellCenter(r.gx, r.gy);
        const levels = towerLevels(votes[r.slug] ?? r.votes);
        const art = brandArt(r.slug) ?? r.art;
        const box = placeArt(art, c.x, c.y, BRAND_CELLS * (1 + GROW * levels));
        return { ...r, art, cx: c.x, cy: c.y, levels, box, depth: depthKey(r.gx + r.gy, LAYER.room) };
      }),
    [rooms, votes],
  );

  // open plots: every free lot is a building site waiting for someone (v7: all eight)
  const sites: Site[] = useMemo(
    () =>
      SITES.length
        ? shownPlots(openCells, district).map(([gx, gy], i) => {
            const c = cellCenter(gx, gy);
            const art = SITES[i % SITES.length];
            const id = `${gx},${gy}`;
            return { id, key: plotKey(id), cx: c.x, cy: c.y, art, box: placeArt(art, c.x, c.y, BUILD_CELLS), depth: depthKey(gx + gy, LAYER.room) };
          })
        : [],
    [openCells, district],
  );

  const plaza = useMemo(() => {
    const c = cellCenter(0.5, 0.5);
    return { c, box: placeArt(PLAZA, c.x, c.y, PLAZA_CELLS), depth: depthKey(2, LAYER.plaza) };
  }, []);

  // the JOIN ring circles the tower; the halo breathes over its dome; the arrival flies in towards its middle
  const ring: Ring = useMemo(() => {
    const b = plaza.box;
    return { cx: b.left + TOWER.cx * b.width, cy: b.top + TOWER.ring * b.height, r: RING_R * b.width };
  }, [plaza]);
  const halo = { x: ring.cx, y: plaza.box.top + TOWER.oculus * plaza.box.height };
  const towerMid = { x: ring.cx, y: plaza.box.top + TOWER.mid * plaza.box.height };

  // whatever stands in front of the hovered or focused building fades so it can be seen
  const ghosts = useMemo(() => {
    const key = hover ?? focus;
    const out = new Set<string>();
    if (!key) return out;
    let t: { l: number; r: number; t: number; b: number; d: number } | null = null;
    if (key === PLAZA_KEY) t = { l: ring.cx - ring.r, r: ring.cx + ring.r, t: plaza.box.top, b: plaza.c.y, d: plaza.depth };
    else {
      const p = placed.find((x) => x.slug === key) ?? sites.find((x) => x.key === key);
      if (p) t = { l: p.box.left + p.box.width * 0.15, r: p.box.left + p.box.width * 0.85, t: p.box.top, b: p.cy, d: p.depth };
    }
    if (!t) return out;
    for (const p of placed) {
      if (p.depth <= t.d) continue;
      const b = p.box;
      const ix = Math.min(t.r, b.left + b.width * 0.85) - Math.max(t.l, b.left + b.width * 0.15);
      const iy = Math.min(t.b, p.cy) - Math.max(t.t, b.top);
      if (ix > 0 && iy > 0 && ix * iy > 0.12 * (t.r - t.l) * (t.b - t.t)) out.add(p.slug);
    }
    return out;
  }, [hover, focus, placed, sites, plaza, ring]);

  // front to back, for hit testing
  const hits: Hit[] = useMemo(() => {
    const list: Hit[] = [
      ...placed.map((p) => ({ key: p.slug, art: p.art, box: p.box, depth: p.depth })),
      ...sites.map((q) => ({ key: q.key, art: q.art, box: q.box, depth: q.depth })),
      { key: PLAZA_KEY, art: PLAZA, box: plaza.box, depth: plaza.depth },
    ];
    return list.sort((a, b) => b.depth - a.depth);
  }, [placed, sites, plaza]);

  // masks are only needed once someone points at the city, so they stay off the first view
  const [wantMasks, setWantMasks] = useState(false);
  useEffect(() => {
    if (wantMasks) return;
    const on = () => setWantMasks(true);
    window.addEventListener("pointermove", on, { once: true, passive: true });
    window.addEventListener("pointerdown", on, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointermove", on);
      window.removeEventListener("pointerdown", on);
    };
  }, [wantMasks]);
  useEffect(() => {
    if (wantMasks) for (const h of hits) loadMask(h.art);
  }, [hits, wantMasks]);

  // ---------- camera ----------
  // v14: close on one building, but the whole building always fits between the name bar (top) and the dock (bottom),
  // which matters on a phone held sideways (about 360 px tall)
  const roomCam = useCallback((p: Placed, phone: boolean, v: View): Cam => {
    const room = Math.max(120, v.h - 150);
    const z = Math.min(phone ? 0.65 : 0.78, room / (p.box.height * 1.04), (v.w * 0.8) / p.box.width);
    return { x: p.cx, y: p.box.top + p.box.height * 0.5, z };
  }, []);
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const sitesRef = useRef(sites);
  sitesRef.current = sites;
  const arrival = useRef<Cam | null>(null);
  const initial = useCallback(
    (v: View, l: Limits, phone: boolean) => {
      const p = initialSlug ? placedRef.current.find((r) => r.slug === initialSlug) : undefined;
      if (p) return roomCam(p, phone, v);
      // home frames the whole city: the tower, every building and every building site
      const boxes = [plaza.box, ...placedRef.current.map((r) => r.box), ...sitesRef.current.map((q) => q.box)];
      const frame = {
        l: Math.min(...boxes.map((b) => b.left)), r: Math.max(...boxes.map((b) => b.left + b.width)),
        t: Math.min(...boxes.map((b) => b.top)), b: Math.max(...boxes.map((b) => b.top + b.height)),
      };
      const home = fitCam(v, l, frame, phone ? 0.9 : 1.2);
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return home;
      // v7: no clouds; the city fades in a little close and settles back to the whole view
      arrival.current = home;
      return { x: home.x * 0.85 + towerMid.x * 0.15, y: home.y * 0.85 + towerMid.y * 0.15, z: Math.min(l.zMax, home.z * 1.18) };
    },
    // the first view is decided once
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const tagRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ x: number; y: number } | null>(null);
  const baseReadyRef = useRef(false);

  // v16.2: the pill grows with the zoom (bigger up close, smaller over the whole city) and never leaves the screen
  const placeTag = (c: Cam, v: View) => {
    const el = tagRef.current;
    if (el && anchor.current) {
      const s = toScreen(c, v, anchor.current.x, anchor.current.y);
      const k = Math.min(1.6, Math.max(0.85, 0.72 + c.z * 0.55));
      const pill = el.firstElementChild as HTMLElement | null;
      const w = (pill?.offsetWidth ?? 160) * k, h = (pill?.offsetHeight ?? 44) * k, m = 12;
      const x = Math.min(Math.max(s.x, w / 2 + m), v.w - w / 2 - m);
      const y = Math.min(Math.max(s.y, h + 72), v.h - m); // 72: below the projects pill at the top
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      el.style.setProperty("--k", k.toFixed(3));
    }
  };

  const updateLod = (c: Cam, v: View) => {
    const t = tierRef.current;
    const n = c.z * dprFor(t);
    setNeed((old) => (n > old * 1.1 ? n : old));
    if (!baseReadyRef.current) return;
    // v15: districts 3-5 have a middle level; a retina screen showing the whole wide city takes it (at up to 1.5x)
    // rather than every full-detail tile
    const lvl = pickLevel(plate, plate.levels.length > 2 ? c.z * Math.min(dprFor(t), 1.5) : n);
    // v16.3: the sharp level comes in whole (a district's L1 is 8-18 small tiles, already inside the weight budget), so
    // a sharp patch never sits next to a soft one: on desktops right after the base, on phones at the first zoom-in
    const base = lvl === plate.levels[0];
    setTiles((old) => {
      const L = plate.levels[1];
      if (!L || (base && t !== "high")) return old;
      // (keys carry their level id, so a district switch still loads its own level)
      if (old.some((k) => k.slice(0, k.lastIndexOf("/")) === L.id)) return old;
      // nearest first, so what is on screen sharpens first
      const near = new Set(visibleTiles(plate, L, c, v, 0));
      const all: string[] = [];
      for (let r = 0; r < L.rows; r++) for (let q = 0; q < L.cols; q++) all.push(`${L.id}/${q}-${r}`);
      return [...old, ...all.filter((k) => near.has(k)), ...all.filter((k) => !near.has(k))];
    });
  };

  const hitTest = (sx: number, sy: number): string | null => {
    const p = toWorld(stage.state.cam, stage.state.view, sx, sy);
    for (const h of hits) {
      const b = h.box;
      const lx = (p.x - b.left) / b.width;
      const ly = (p.y - b.top) / b.height;
      if (lx < 0 || ly < 0 || lx > 1 || ly > 1) continue;
      const m = masks.get(maskUrl(h.art));
      if (!m) return h.key;
      if (m.a[Math.floor(ly * (m.h - 1)) * m.w + Math.floor(lx * (m.w - 1))] > 60) return h.key;
    }
    return null;
  };

  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const bounds = useMemo(
    () => reach(boundsFor(plate, district), [...placed.map((p) => p.box), ...sites.map((q) => q.box), plaza.box]),
    [placed, sites, plaza, plate, district],
  );
  const stage = useStage(
    bounds,
    initial,
    {
      onFrame: placeTag,
      onSettle: updateLod,
      onHover: (sx, sy) => setHover(hitTest(sx, sy)),
      // (demo: the hover pill still names buildings; taps below only zoom on a double tap)
      onLeave: () => setHover(null),
      onPress: (sx, sy) => setHover(hitTest(sx, sy)),
      onDragStart: () => setHover(null),
      onTap: (sx, sy, type) => {
        const hit = hitTest(sx, sy);
        if (type !== "mouse") setHover(null);
        const now = performance.now();
        const prev = lastTap.current;
        lastTap.current = { t: now, x: sx, y: sy };
        if (!hit || demo) {
          if (focus) setFocus(null);
          // double-click / double-tap on the open map zooms in there
          if (now - prev.t < 320 && Math.hypot(sx - prev.x, sy - prev.y) < 30) {
            lastTap.current.t = 0;
            stage.zoomBy(1.6, sx, sy, 300);
          }
          return;
        }
        // v16.9: a guest gets the sign-up popup (Shell's Gate), not a jump to the sign-up page
        if (hit === PLAZA_KEY) { if (signedIn) openScreen({ kind: "center" }); else window.dispatchEvent(new CustomEvent("vt-gate", { detail: "build" })); }
        else if (hit.startsWith("@plot:")) { if (signedIn) router.push("/join"); else window.dispatchEvent(new CustomEvent("vt-gate", { detail: "build" })); }
        else {
          selectRoom(hit);
          openProfile(hit);
        }
      },
    },
    { dragging: styles.dragging },
    { pinchOnly: demo },
  );

  useEffect(() => {
    tierRef.current = readTier();
    setHi(tierRef.current === "high" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    // art is sized for where the camera is headed (the whole city), not for the arrival close-up
    updateLod(arrival.current ?? stage.state.cam, stage.state.view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onBaseLoad = useCallback(() => {
    if (baseReadyRef.current) return;
    baseReadyRef.current = true;
    setBaseReady(true);
  }, []);
  useEffect(() => {
    if (!baseReady) return;
    updateLod(stage.state.cam, stage.state.view);
    if (arrival.current) updateLod(arrival.current, stage.state.view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseReady]);

  // the city fades in once the painted plate and the tower are in (or after a few seconds, whatever happens)
  const mounted = useRef(0);
  useEffect(() => {
    mounted.current = performance.now();
    const t = setTimeout(() => setReveal(true), 4500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (reveal || !baseReady || !towerReady) return;
    const t = setTimeout(() => setReveal(true), Math.max(0, 650 - (performance.now() - mounted.current)));
    return () => clearTimeout(t);
  }, [baseReady, towerReady, reveal]);
  useEffect(() => {
    if (!reveal || !arrival.current) return;
    stage.flyTo(arrival.current, 1900);
    arrival.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);

  // v14: once the city is in view, every new arrival this visitor has not seen rises from its plot, newest first
  useEffect(() => {
    // a shared link opens on one room's profile: arrivals wait for an ordinary visit to the city
    if (!reveal || peek || initialSlug) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(localStorage.getItem("vt-seen") ?? "[]");
    } catch {}
    const fresh = placed.filter((p) => p.isNew && !seen.includes(`${p.slug}@${p.approvedAt}`))
      .sort((a, b) => Date.parse(b.approvedAt ?? "") - Date.parse(a.approvedAt ?? "")).slice(0, 6);
    if (!fresh.length) return;
    const t0 = setTimeout(() => {
      setArriving(Object.fromEntries(fresh.map((p, i) => [p.slug, i * 1100])));
      setToast(fresh.length === 1 ? `${fresh[0].profile.name} just moved in` : `${fresh.length} new neighbours just moved in`);
    }, 2900);
    const t1 = setTimeout(() => {
      setArriving({});
      try {
        localStorage.setItem("vt-seen", JSON.stringify([...seen, ...fresh.map((p) => `${p.slug}@${p.approvedAt}`)].slice(-200)));
      } catch {}
    }, 2900 + fresh.length * 1100 + 3800);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
    };
    // decided once, when the city first shows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal]);

  // the hover label follows its building
  useLayoutEffect(() => {
    if (!hover) anchor.current = null;
    else if (hover === PLAZA_KEY) anchor.current = { x: halo.x, y: plaza.box.top + plaza.box.height * 0.02 };
    else {
      const p = placed.find((x) => x.slug === hover) ?? sites.find((x) => x.key === hover);
      anchor.current = p ? { x: p.cx, y: p.box.top + p.box.height * 0.04 - 8 } : null;
    }
    placeTag(stage.state.cam, stage.state.view);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hover, placed, sites, plaza]);

  const phone = () => stage.state.phone;

  const selectRoom = (slug: string) => {
    const p = placed.find((r) => r.slug === slug);
    if (!p) return;
    setFocus(slug);
    stage.flyTo(roomCam(p, phone(), stage.state.view));
  };

  const openScreen = (detail: unknown) => window.dispatchEvent(new CustomEvent("vt-open", { detail }));
  const openProfile = (slug: string) => {
    setProfile(slug);
    setFocus(slug);
    openScreen({ kind: "browse", slug });
  };
  // v16: the shell reports who's signed in, which screen is open, and votes (the building grows once you're back)
  useEffect(() => {
    const onMe = (e: Event) => setSignedIn(!!(e as CustomEvent<{ signedIn: boolean }>).detail.signedIn);
    const onScreen = (e: Event) => {
      const d = (e as CustomEvent<{ open: boolean; slug: string | null }>).detail;
      setProfile(d.slug);
      // v16.3: nothing in the city animates under an open window (its blurred backdrop would redraw every frame)
      document.documentElement.toggleAttribute("data-vt-still", d.open);
      if (!d.open && pendingPulse.current) {
        const p = pendingPulse.current;
        pendingPulse.current = null;
        setTimeout(() => setPulse(p), 350);
        setTimeout(() => setPulse((q) => (q === p ? null : q)), 2600);
      }
    };
    const onVoted = (e: Event) => {
      const { slug, votes: n } = (e as CustomEvent<{ slug: string; votes: number }>).detail;
      setVotes((v) => {
        const was = towerLevels(v[slug] ?? rooms.find((r) => r.slug === slug)?.votes ?? 0), now = towerLevels(n);
        if (now !== was) pendingPulse.current = { slug, dir: now > was ? 1 : -1 };
        return { ...v, [slug]: n };
      });
    };
    window.addEventListener("vt-me", onMe);
    window.addEventListener("vt-screen", onScreen);
    window.addEventListener("vt-voted", onVoted);
    return () => {
      window.removeEventListener("vt-me", onMe);
      window.removeEventListener("vt-screen", onScreen);
      window.removeEventListener("vt-voted", onVoted);
    };
  }, [rooms]);

  // keyboard: arrows / WASD pan, + / - zoom, Esc closes the profile, then the focus
  useEffect(() => {
    if (demo) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Escape") {
        if (!profile) setFocus(null);
        return;
      }
      if (profile || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const dir: Record<string, [number, number]> = {
        arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1],
      };
      if (dir[k]) {
        e.preventDefault();
        stage.push(dir[k][0], dir[k][1]);
      } else if (k === "+" || k === "=") stage.zoomBy(1.35);
      else if (k === "-" || k === "_") stage.zoomBy(1 / 1.35);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const randomRoom = () => {
    const others = placed.filter((p) => p.slug !== focus);
    const r = others[Math.floor(Math.random() * others.length)];
    if (r) selectRoom(r.slug);
  };

  const focused = placed.find((p) => p.slug === focus) ?? null;
  const hoverRoom = hover && !hover.startsWith("@") ? placed.find((p) => p.slug === hover) ?? null : null;

  // light around the base of what is hovered (breathing) or in focus (steady)
  const glow = useMemo(() => {
    const key = hover ?? focus;
    if (!key) return null;
    if (key === PLAZA_KEY) {
      // the plaza's two-step plinth is deep, so its light reaches further out
      const f = footprint(plaza.box, PLAZA);
      return { x: plaza.c.x, y: plaza.c.y + 24, hw: f.hw + 70, hh: f.hh + 35, z: plaza.depth - 2, color: MINT, steady: false };
    }
    const q = sites.find((x) => x.key === key);
    if (q) return { x: q.cx, y: q.cy + 10, ...footprint(q.box, q.art), z: q.depth - 2, color: MINT, steady: false, ants: true };
    const p = placed.find((x) => x.slug === key);
    if (!p) return null;
    return { x: p.cx, y: p.cy + 10, ...footprint(p.box, p.art), z: p.depth - 2, color: p.profile.accent ?? MINT, steady: key === focus && key !== hover };
  }, [hover, focus, placed, sites, plaza]);

  // ---------- the world layer (re-renders only on hover, focus, votes or a sharper LOD) ----------
  const px = (b: Box) => 0.9 * need * b.width;
  const sprites = useMemo(
    () => (
      <>
        <PlateLayer key={plate.v} plate={plate} tiles={tiles} onBaseLoad={onBaseLoad} />
        {/* open plots always glow mint, so they read as free land waiting for someone */}
        {sites.map((q) => (
          <BaseGlow key={`g${q.key}`} x={q.cx} y={q.cy + 10} {...footprint(q.box, q.art)} z={q.depth - 3} color={MINT} soft />
        ))}
        {glow && <BaseGlow key={hover ?? focus ?? ""} {...glow} />}

        <Pic art={PLAZA} px={px(plaza.box)} className={styles.art} alt="Tribe Center" priority onLoad={onTowerLoad}
          style={{ left: plaza.box.left, top: plaza.box.top, width: plaza.box.width, height: plaza.box.height, zIndex: plaza.depth }} />
        {towerReady && (
          <>
            {/* the halo over the dome breathes all the time and brightens when pointed at */}
            <div className={`${styles.halo} ${hover === PLAZA_KEY ? styles.haloHot : ""}`} style={{ left: halo.x, top: halo.y, zIndex: plaza.depth + 1 }} />
            {/* the ring goes around the tower: its far half under the plaza art (the tower hides it), its near half over it */}
            <JoinRing ring={ring} back={plaza.depth - 1} front={plaza.depth + 1} hot={hover === PLAZA_KEY} phrase={signedIn ? SIGNED_IN_PHRASE : undefined} />
          </>
        )}

        {sites.map((q) => (
          <div key={q.key} className={`${styles.room} ${focus ? styles.dim : ""}`} style={{ zIndex: q.depth }}>
            <Pic art={q.art} px={px(q.box)} className={styles.art} alt=""
              style={{ left: q.box.left, top: q.box.top, width: q.box.width, height: q.box.height }} />
          </div>
        ))}

        {placed.map((p) => {
          const d = arriving[p.slug];
          const up = d !== undefined;
          const hw = footprint(p.box, p.art).hw;
          return (
          <div key={p.slug}
            className={`${styles.room} ${focus && focus !== p.slug ? styles.dim : ""} ${ghosts.has(p.slug) ? styles.seeThrough : ""} ${up ? styles.arriving : ""} ${pulse?.slug === p.slug ? (pulse.dir > 0 ? styles.grew : styles.shrank) : ""}`}
            style={{ zIndex: p.depth, ["--accent" as string]: p.profile.accent ?? "#72c6bd", ...(up && { ["--d" as string]: `${d}ms` }) }}>
            <Pic art={p.art} px={px(p.box)} className={styles.art} alt={p.profile.name}
              style={{ left: p.box.left, top: p.box.top, width: p.box.width, height: p.box.height }} />
            {p.art.sign && <Sign art={p.art} box={p.box} name={p.profile.name} logo={p.profile.logo} accent={p.profile.accent ?? "#3ee08a"} />}
            {up && (
              <>
                <div className={styles.beam}
                  style={{ left: p.box.left + p.box.width * 0.12, width: p.box.width * 0.76, top: p.box.top, ["--h" as string]: `${p.cy - p.box.top}px` }} />
                {[-0.75, -0.3, 0.3, 0.75].map((f, i) => (
                  <div key={i} className={styles.dust}
                    style={{ left: p.cx + f * hw, top: p.cy + Math.abs(f) * -0.1 * hw + 0.12 * hw, ["--s" as string]: `${hw * 0.7}px`, ["--dx" as string]: `${f * 40}%`, ["--k" as string]: `${i * 90}ms` }} />
                ))}
              </>
            )}
            {!up && p.profile.motion && p.profile.motion !== "none" && (
              <RoomMotion kind={p.profile.motion} x={p.cx} y={p.box.top + p.box.height * 0.03} w={p.box.width} color={p.profile.accent ?? MINT} />
            )}
            {p.profile.onAir && (
              <div className={styles.onAir} style={{ left: p.cx + TILE_W * 0.2, top: p.box.top + p.box.height * 0.3 }}>ON AIR</div>
            )}
          </div>
          );
        })}
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tiles, sites, plaza, ring, placed, hover, focus, ghosts, need, onBaseLoad, towerReady, glow, plate, arriving, pulse, hi, signedIn],
  );

  return (
    <div className={`${styles.root} ${demo ? styles.demo : ""}`}>
      <div className={styles.panel}>
        <div ref={stage.stageRef} className={`${styles.stage} ${hover && !demo ? styles.pointer : ""} ${reveal ? styles.shown : ""}`} {...stage.bind}>
          <div ref={stage.worldRef} className={styles.world}>
            {sprites}
          </div>
        </div>


        <div className={styles.vignette} aria-hidden />

        {/* v16.2: a hover pill over the building (name and what it is), sized with the zoom, kept on screen */}
        <div ref={tagRef} className={styles.tagWrap}>
          {hover && hover !== focus && (
            <div className={styles.tag} key={hover}>
              <b>{hover === PLAZA_KEY ? "Vibe Center" : hover.startsWith("@plot:") ? "Empty plot" : hoverRoom?.profile.name}</b>
              <small>{hover === PLAZA_KEY ? (signedIn ? "Everything in one place" : "Join Vibe Tribe") : hover.startsWith("@plot:") ? "Put your project here" : hoverRoom?.profile.category}</small>
            </div>
          )}
        </div>
      </div>

      {toast && <div className={styles.toast} onAnimationEnd={() => setToast(null)}>{toast}</div>}
      {/* v16: the glass HUD, chat panel and every screen over the city */}
      {!peek && !demo && <Shell initialSlug={initialSlug} />}
    </div>
  );
}
