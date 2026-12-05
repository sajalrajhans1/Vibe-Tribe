"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicRoom, RoomArt } from "@/lib/types";
import { cellCenter, cellCorners, cellHash, clampCam, diamond, placeArt, PLAZA_FILL, TILE_W, TILE_H, LEVEL_H, towerLevels, worldCells, WORLD, MAX_ZOOM } from "@/lib/iso";
import { SCENERY } from "@/lib/scenery";
import ProfileCard from "./ProfileCard";
import styles from "./World.module.css";

type Cam = { x: number; y: number; z: number };
type Placed = PublicRoom & { box: ReturnType<typeof placeArt>; cx: number; cy: number; levels: number; order: number };

const PLAZA_ART: RoomArt = { url: "/rooms/plaza.webp?v=5", w: 915, h: 664, left: 0, right: 914, cornerY: 321 };
const MIN_Z = 0.3;

/** Dark or white text, whichever reads better on the given hex colour. */
function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? "#0d1418" : "#ffffff";
}
const MAX_Z = MAX_ZOOM;

// Alpha masks so hover/click only hit the visible building, not the transparent PNG box.
const MASK_W = 192;
const masks = new Map<string, { w: number; h: number; a: Uint8ClampedArray }>();
function loadMask(url: string) {
  if (masks.has(url)) return;
  const img = new Image();
  img.onload = () => {
    const h = Math.round((img.height / img.width) * MASK_W);
    const c = document.createElement("canvas");
    c.width = MASK_W;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, MASK_W, h);
    const d = ctx.getImageData(0, 0, MASK_W, h).data;
    const a = new Uint8ClampedArray(MASK_W * h);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    masks.set(url, { w: MASK_W, h, a });
  };
  img.src = url;
}

export default function World({ rooms, openCells, initialSlug }: { rooms: PublicRoom[]; openCells: [number, number][]; initialSlug?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState<Cam>({ x: 0, y: TILE_H, z: 0.55 });
  const camRef = useRef(cam);
  const target = useRef<Cam | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(initialSlug ?? null);
  const [profile, setProfile] = useState<string | null>(initialSlug ?? null);
  const [votes, setVotes] = useState<Record<string, number>>(() => Object.fromEntries(rooms.map((r) => [r.slug, r.votes])));
  const [toast, setToast] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 1200, h: 800 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const put = useCallback((c: Cam) => setCam(clampCam(c, sizeRef.current)), []);

  const placed: Placed[] = useMemo(() => {
    return rooms
      .map((r) => {
        const c = cellCenter(r.gx, r.gy);
        const levels = towerLevels(votes[r.slug] ?? r.votes);
        const box = placeArt(r.art, c.x, c.y - levels * LEVEL_H);
        return { ...r, box, cx: c.x, cy: c.y, levels, order: r.gx + r.gy };
      })
      .sort((a, b) => a.order - b.order || a.gx - b.gx);
  }, [rooms, votes]);

  const plaza = useMemo(() => {
    const c = cellCenter(0.5, 0.5);
    return { c, box: placeArt(PLAZA_ART, c.x, c.y, 2, PLAZA_FILL) };
  }, []);

  // The whole world is city: a road grid, member rooms, open plots, and ambient scenery in every other cell.
  const ground = useMemo(() => {
    const region = worldCells();
    const inRegion = new Set(region.map(([x, y]) => `${x},${y}`));
    const isPlaza = (x: number, y: number) => (x === 0 || x === 1) && (y === 0 || y === 1);
    const roomCells = new Set(placed.map((p) => `${p.gx},${p.gy}`));
    const openSet = new Set(openCells.map(([x, y]) => `${x},${y}`));
    const blocks = region.filter(([x, y]) => !isPlaza(x, y) && !openSet.has(`${x},${y}`));
    const scenery = SCENERY.length
      ? blocks.filter(([x, y]) => !roomCells.has(`${x},${y}`)).map(([x, y]) => {
          const art = SCENERY[Math.floor(cellHash(x, y) * SCENERY.length)];
          const c = cellCenter(x, y);
          return { key: `${x},${y}`, art, box: placeArt(art, c.x, c.y), order: x + y };
        })
      : [];
    // lane markings on every street between two cells of the world (not inside the plaza)
    const lanes: number[][] = [];
    for (const [x, y] of region) {
      const k = cellCorners(x, y);
      if (inRegion.has(`${x + 1},${y}`) && !(isPlaza(x, y) && isPlaza(x + 1, y))) lanes.push([k.right.x, k.right.y, k.bottom.x, k.bottom.y]);
      if (inRegion.has(`${x},${y + 1}`) && !(isPlaza(x, y) && isPlaza(x, y + 1))) lanes.push([k.left.x, k.left.y, k.bottom.x, k.bottom.y]);
    }
    // street trees at the side corners of every block's sidewalk
    const trees: number[][] = [];
    for (const [x, y] of blocks) {
      const c = cellCenter(x, y);
      if (cellHash(x + 7, y) > 0.35) trees.push([c.x - (TILE_W / 2) * 0.84, c.y + 4]);
      if (cellHash(x, y + 7) > 0.35) trees.push([c.x + (TILE_W / 2) * 0.84, c.y + 4]);
    }
    const box = { x: WORLD.cx - WORLD.hx, y: WORLD.cy - WORLD.hy, w: WORLD.hx * 2, h: WORLD.hy * 2 };
    return { blocks, scenery, lanes, trees: trees.sort((p, q) => p[1] - q[1]), box };
  }, [placed, openCells]);

  useEffect(() => {
    placed.forEach((p) => loadMask(p.art.url));
  }, [placed]);

  // keep a ref in sync for event handlers + run the camera easing loop
  useEffect(() => {
    camRef.current = cam;
  }, [cam]);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const t = target.current && clampCam(target.current, sizeRef.current);
      if (t) {
        const c = camRef.current;
        const k = 0.14;
        const n = { x: c.x + (t.x - c.x) * k, y: c.y + (t.y - c.y) * k, z: c.z + (t.z - c.z) * k };
        if (Math.abs(n.x - t.x) < 0.5 && Math.abs(n.y - t.y) < 0.5 && Math.abs(n.z - t.z) < 0.002) {
          target.current = null;
          put(t);
        } else put(n);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onResize = () => {
      sizeRef.current = { w: window.innerWidth, h: window.innerHeight };
      setSize(sizeRef.current);
      setCam((c) => clampCam(c, sizeRef.current));
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // fit the whole city on first load (or fly to a shared room)
  useEffect(() => {
    const w = window.innerWidth;
    const fit = w < 700 ? 0.42 : Math.min(0.85, Math.max(0.55, w / 2000));
    if (initialSlug) {
      const p = placed.find((r) => r.slug === initialSlug);
      if (p) {
        put({ x: p.cx, y: p.cy - 40, z: w < 700 ? 0.8 : 1.15 });
        return;
      }
    }
    put({ x: 0, y: TILE_H * 0.75, z: fit });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toWorld = useCallback(
    (sx: number, sy: number) => {
      const c = camRef.current;
      return { x: (sx - size.w / 2) / c.z + c.x, y: (sy - size.h / 2) / c.z + c.y };
    },
    [size],
  );

  const hitTest = useCallback(
    (sx: number, sy: number): string | null => {
      const p = toWorld(sx, sy);
      for (let i = placed.length - 1; i >= 0; i--) {
        const r = placed[i];
        const b = r.box;
        const lx = (p.x - b.left) / b.width;
        const ly = (p.y - b.top) / b.height;
        // tower slabs below the image count as part of the room
        if (r.levels && Math.abs(p.x - r.cx) < TILE_W * 0.3 && p.y > r.cy - r.levels * LEVEL_H && p.y < r.cy + TILE_H * 0.4) return r.slug;
        if (lx < 0 || ly < 0 || lx > 1 || ly > 1) continue;
        const m = masks.get(r.art.url);
        if (!m) return r.slug;
        const a = m.a[Math.floor(ly * (m.h - 1)) * m.w + Math.floor(lx * (m.w - 1))];
        if (a > 60) return r.slug;
      }
      return null;
    },
    [placed, toWorld],
  );

  // ----- pointer: drag to pan, pinch to zoom, tap to select -----
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ moved: number; startDist?: number; startZ?: number } | null>(null);

  const zoomAt = useCallback(
    (sx: number, sy: number, nz: number) => {
      const c = camRef.current;
      const z = Math.min(MAX_Z, Math.max(MIN_Z, nz));
      const before = { x: (sx - size.w / 2) / c.z + c.x, y: (sy - size.h / 2) / c.z + c.y };
      const nx = before.x - (sx - size.w / 2) / z;
      const ny = before.y - (sy - size.h / 2) / z;
      target.current = null;
      put({ x: nx, y: ny, z });
    },
    [size],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      drag.current = { moved: 99, startDist: Math.hypot(a.x - b.x, a.y - b.y), startZ: camRef.current.z };
    } else drag.current = { moved: 0 };
    target.current = null;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === "mouse") setHover(hitTest(e.clientX, e.clientY));
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (!d) return;
    if (pointers.current.size >= 2 && d.startDist && d.startZ) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d.startZ * (dist / d.startDist));
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    if (d.moved > 6) {
      const c = camRef.current;
      put({ ...c, x: c.x - dx / c.z, y: c.y - dy / c.z });
      if (e.pointerType !== "mouse") setHover(null);
    } else if (e.pointerType !== "mouse") {
      // press-and-hold lifts the block on touch, like hover on desktop
      setHover(hitTest(e.clientX, e.clientY));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    drag.current = null;
    if (d && d.moved <= 6) {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) selectRoom(hit);
      else if (focus) setFocus(null);
    }
    if (e.pointerType !== "mouse") setHover(null);
  };

  const onWheel = (e: React.WheelEvent) => {
    zoomAt(e.clientX, e.clientY, camRef.current.z * Math.exp(-e.deltaY * 0.0015));
  };

  const flyTo = useCallback((slug: string, z?: number) => {
    const p = placed.find((r) => r.slug === slug);
    if (!p) return;
    const mobile = window.innerWidth < 700;
    target.current = { x: p.cx, y: p.cy - 30 - p.levels * LEVEL_H, z: z ?? (mobile ? 0.85 : 1.25) };
  }, [placed]);

  const selectRoom = (slug: string) => {
    setFocus(slug);
    flyTo(slug);
  };

  const openProfile = (slug: string) => {
    setProfile(slug);
    setFocus(slug);
    window.history.replaceState(null, "", `/p/${slug}`);
  };
  const closeProfile = () => {
    setProfile(null);
    window.history.replaceState(null, "", "/");
  };

  // keyboard: Esc closes, +/- zoom
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (profile) closeProfile();
        else setFocus(null);
      }
      if (e.key === "+" || e.key === "=") target.current = { ...camRef.current, z: Math.min(MAX_Z, camRef.current.z * 1.25) };
      if (e.key === "-") target.current = { ...camRef.current, z: Math.max(MIN_Z, camRef.current.z / 1.25) };
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const zoomBtn = (f: number) => (target.current = { ...camRef.current, ...(target.current ?? {}), z: Math.min(MAX_Z, Math.max(MIN_Z, camRef.current.z * f)) });

  const randomRoom = () => {
    const others = placed.filter((p) => p.slug !== focus);
    const r = others[Math.floor(Math.random() * others.length)];
    if (r) selectRoom(r.slug);
  };

  const focused = placed.find((p) => p.slug === focus) ?? null;
  const profRoom = placed.find((p) => p.slug === profile) ?? null;

  // The city layer only changes on hover/focus/votes, not while panning: memoised so a camera
  // move re-renders one transform instead of every building.
  // Static layer: ground, scenery and the plaza never change while you hover or pan.
  const scene = useMemo(() => (
    <>
          {/* ground: roads between blocks, sidewalks, street trees, and dashed plots where the next rooms can join */}
          <svg className={styles.ground} viewBox={`${ground.box.x} ${ground.box.y} ${ground.box.w} ${ground.box.h}`} style={{ left: ground.box.x, top: ground.box.y, width: ground.box.w, height: ground.box.h }}>
            <defs>
              <radialGradient id="vt-tree" cx="35%" cy="30%" r="75%">
                <stop offset="0" stopColor="#8fb36a" /><stop offset=".6" stopColor="#4f7d3c" /><stop offset="1" stopColor="#2f5228" />
              </radialGradient>
            </defs>
            <rect x={ground.box.x} y={ground.box.y} width={ground.box.w} height={ground.box.h} className={styles.asphalt} />
            {ground.lanes.map((l, i) => <line key={`l${i}`} className={styles.lane} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} />)}
            {openCells.map(([x, y]) => (
              <g key={`o${x},${y}`}>
                <polygon className={styles.lawn} points={diamond(x, y, 1, 0.86)} />
                <polygon className={styles.plot} points={diamond(x, y, 1, 0.66)} />
              </g>
            ))}
            <polygon className={styles.walk} points={diamond(0, 0, 2, 0.95)} />
            {ground.blocks.map(([x, y]) => <polygon key={`w${x},${y}`} className={styles.walk} points={diamond(x, y, 1, 0.83)} />)}
            {ground.trees.map((t, i) => (
              <g key={`t${i}`} transform={`translate(${t[0]} ${t[1]})`}>
                <ellipse cx="9" cy="5" rx="17" ry="8" fill="rgba(20,30,25,.22)" />
                <rect x="-1.5" y="-12" width="3" height="14" fill="#5a4636" />
                <circle cy="-20" r="13" fill="url(#vt-tree)" />
              </g>
            ))}
          </svg>

          {/* ambient scenery in every free cell (decorative, not clickable) */}
          {ground.scenery.map((g) => (
            <img key={g.key} className={styles.scenery} src={g.art.url} alt="" draggable={false} decoding="async" loading="lazy"
              style={{ left: g.box.left, top: g.box.top, width: g.box.width, height: g.box.height, zIndex: 1000 + g.order * 10 }} />
          ))}

          {/* Tribe Center: the 2x2 landmark, drawn larger than any room, with the biggest sign in the city */}
          <img className={styles.art} src={PLAZA_ART.url} alt="Tribe Center plaza" draggable={false} fetchPriority="high"
            style={{ left: plaza.box.left, top: plaza.box.top, width: plaza.box.width, height: plaza.box.height, zIndex: 1012 }} />
          <div className={styles.mega} style={{ left: plaza.c.x, top: plaza.box.top + plaza.box.height * 0.06, zIndex: 1013 }}>
            <div className={styles.megaBoard}>
              <span className={styles.megaKicker}>Welcome to</span>
              <span className={styles.megaTitle}>VIBE TRIBE</span>
              <span className={styles.megaSub}>Tribe Center · {placed.length} rooms open</span>
            </div>
            <i className={styles.megaLeg} style={{ left: "22%" }} />
            <i className={styles.megaLeg} style={{ left: "78%" }} />
          </div>

    </>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [ground, plaza, openCells, placed.length]);

  const city = useMemo(() => (
    <>
          {scene}
          {placed.map((p) => {
            const lifted = hover === p.slug || focus === p.slug;
            const accent = p.profile.accent ?? "#72c6bd";
            return (
              <div key={p.slug} className={`${styles.room} ${lifted ? styles.lifted : ""} ${focus && focus !== p.slug ? styles.dim : ""}`}
                style={{ zIndex: hover === p.slug || focus === p.slug ? 1000 + p.order * 10 + 8 : 1000 + p.order * 10 + 5, ["--accent" as string]: accent }}>
                {Array.from({ length: p.levels }).map((_, i) => (
                  <svg key={i} className={styles.level} viewBox="-50 -25 100 60"
                    style={{ left: p.cx - TILE_W * 0.47, top: p.cy - TILE_H * 0.47 - (i + 1) * LEVEL_H, width: TILE_W * 0.94, height: TILE_H * 0.94 * 1.2 }}>
                    <polygon points="-50,0 0,25 0,35 -50,10" fill="#3c4148" />
                    <polygon points="50,0 0,25 0,35 50,10" fill="#2c3036" />
                    <polygon points="0,-25 50,0 0,25 -50,0" fill="#5a6068" />
                    <polyline points="-50,0 0,25 50,0" fill="none" stroke={accent} strokeOpacity=".7" strokeWidth=".8" />
                  </svg>
                ))}
                {p.profile.billboard && (() => {
                  // roadside billboard on the block's back-left edge, skewed onto the isometric plane
                  const bw = TILE_W * 0.26;
                  const bh = bw * 0.68;
                  const gx = p.cx - TILE_W * 0.2;
                  const gy = p.cy - TILE_H * 0.2 - p.levels * LEVEL_H;
                  const by = Math.min(gy - 40, p.box.top + p.box.height * 0.34);
                  return (
                    <div className={styles.billboard} style={{ left: gx - bw / 2, top: by - bh, width: bw, height: gy - by + bh }}>
                      <i className={styles.pole} style={{ left: bw * 0.22 }} />
                      <i className={styles.pole} style={{ left: bw * 0.74 }} />
                      <div className={styles.board} style={{ height: bh }}>
                        <span className={styles.boardHead} style={{ color: inkOn(accent) }}>{p.profile.name}</span>
                        <img src={p.profile.billboard} alt="" draggable={false} loading="lazy" decoding="async" />
                      </div>
                    </div>
                  );
                })()}
                <img className={styles.art} src={p.art.url} alt={p.profile.name} draggable={false} decoding="async"
                  style={{ left: p.box.left, top: p.box.top, width: p.box.width, height: p.box.height }} />
                {p.profile.onAir && (
                  <div className={styles.onAir} style={{ left: p.cx + TILE_W * 0.2, top: p.box.top + p.box.height * 0.3 }}>ON AIR</div>
                )}
                {p.isNew && <div className={styles.newBadge} style={{ left: p.cx, top: p.box.top - 6 }}>NEW</div>}
                {/* the room's "mainframe": click to open the full profile */}
                <button className={styles.mainframe} aria-label={`Open ${p.profile.name} profile`}
                  style={{ left: p.cx + TILE_W * 0.12, top: p.cy + TILE_H * 0.12 - p.levels * LEVEL_H, opacity: focus === p.slug ? 1 : 0, pointerEvents: focus === p.slug ? "auto" : "none" }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={() => openProfile(p.slug)}>
                  <span className={styles.screen}><span className={styles.scan} /></span>
                  <span className={styles.mfLabel}>Open profile</span>
                </button>
                {hover === p.slug && focus !== p.slug && (
                  <div className={styles.tag} style={{ left: p.cx, top: p.box.top - 16 }}>
                    {p.profile.name}
                    <small>{p.profile.category}</small>
                  </div>
                )}
              </div>
            );
          })}
    </>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [placed, hover, focus, scene]);

  const world = `translate(${size.w / 2}px, ${size.h / 2}px) scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)`;

  return (
    <div className={styles.root}>
      <div className={styles.sky} />
      <div
        ref={stage}
        className={`${styles.stage} ${hover ? styles.pointer : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setHover(null)}
        onWheel={onWheel}
      >
        <div className={styles.world} style={{ transform: world, ["--iz" as string]: Math.min(2.2, 1 / cam.z) }}>
          {city}
        </div>
      </div>

      {/* HUD */}
      <header className={styles.top}>
        <div className={styles.brand}>
          <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden><path d="M13 1 25 7 13 13 1 7Z" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M1 11l12 6 12-6" fill="none" stroke="currentColor" strokeWidth="1.4" opacity=".5" /></svg>
          <span>Vibe Tribe</span>
        </div>
        <div className={styles.pill}><span className={styles.dot} /> {rooms.length} rooms open</div>
      </header>

      {focused && !profile && (
        <div className={styles.focusBar}>
          <div>
            <div className={styles.fbName}>{focused.profile.name}</div>
            <div className={styles.fbTag}>{focused.profile.tagline}</div>
          </div>
          <button className={styles.primary} onClick={() => openProfile(focused.slug)}>Meet them</button>
          <button className={styles.ghost} onClick={() => setFocus(null)} aria-label="Back to map">✕</button>
        </div>
      )}

      <div className={styles.bottom}>
        <button className={styles.round} onClick={randomRoom} title="Jump to a random room" aria-label="Random room">⤨</button>
        <a className={styles.cta} href="/join">Open your room</a>
      </div>

      <div className={styles.zoom}>
        <button className={styles.round} onClick={() => zoomBtn(1.3)} aria-label="Zoom in">+</button>
        <button className={styles.round} onClick={() => zoomBtn(1 / 1.3)} aria-label="Zoom out">−</button>
      </div>
      <div className={styles.hint}>Drag to pan · scroll or pinch to zoom</div>

      {profRoom && (
        <ProfileCard room={profRoom} votes={votes[profRoom.slug] ?? profRoom.votes} onClose={closeProfile}
          onVoted={(n) => setVotes((v) => ({ ...v, [profRoom.slug]: n }))} onToast={setToast} />
      )}
      {toast && <div className={styles.toast} onAnimationEnd={() => setToast(null)}>{toast}</div>}
    </div>
  );
}
