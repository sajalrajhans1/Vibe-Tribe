"use client";

// Pan, zoom, inertia and flights for the world map (docs/world-v2-plan.md 7.2).
// The camera lives in refs and one requestAnimationFrame loop writes the world layer's transform directly,
// so moving the map never re-renders React. The loop only runs while something moves.
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import {
  type Cam, type Flight, type Limits, type Plate, type Sample, type View,
  INERTIA_STOP, INERTIA_TAU, clamp, clampCam, flightAt, limits, releaseVelocity, rubber, startFlight, toWorld, zoomAround,
} from "@/lib/camera";

export type StageHandlers = {
  /** Every written frame (keep it cheap). */
  onFrame?: (c: Cam, v: View) => void;
  /** 150 ms after motion stops. */
  onSettle?: (c: Cam, v: View) => void;
  onHover?: (sx: number, sy: number) => void;
  onLeave?: () => void;
  /** A tap or click that did not move the map. */
  onTap?: (sx: number, sy: number, pointerType: string) => void;
  /** Touch press (before we know whether it becomes a drag): highlight what is under the finger. */
  onPress?: (sx: number, sy: number) => void;
  /** A press turned into a drag or pinch. */
  onDragStart?: () => void;
};

type Drag = { moved: number; raw: Cam; dragging: boolean };
type Pinch = { d0: number; z0: number; wx: number; wy: number };

const TAP_SLOP = 6;
const KEY_PUSH = 0.9; // px per ms of velocity per arrow key press

export function useStage(
  plate: Plate,
  initial: (v: View, l: Limits, phone: boolean) => Cam,
  handlers: StageHandlers,
  classes: { dragging: string },
  opts: { pinchOnly?: boolean } = {},
) {
  const pinchOnly = !!opts.pinchOnly;
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const h = useRef(handlers);
  h.current = handlers;

  const s = useRef({
    cam: { x: plate.cx, y: plate.cy, z: 0.5 } as Cam,
    view: { w: 1, h: 1 } as View,
    lim: { zMin: 0.3, zMax: 1.2 } as Limits,
    phone: false,
    ready: false,
    raf: 0,
    last: 0,
    moving: false,
    idle: 0 as ReturnType<typeof setTimeout> | 0,
    flight: null as Flight | null,
    wheel: null as { z: number; sx: number; sy: number } | null,
    vel: { vx: 0, vy: 0 },
    inertia: false,
    spring: false,
    pointers: new Map<number, { x: number; y: number }>(),
    drag: null as Drag | null,
    /** where a mouse drag wants the camera; the frame loop eases toward it, so dragging glides (v7) */
    dragTo: null as Cam | null,
    /** the zoom last written to the world layer's --z */
    zVar: 1,
    pinch: null as Pinch | null,
    samples: [] as Sample[],
  }).current;

  const write = useCallback(() => {
    const el = worldRef.current;
    const { cam: c, view: v } = s;
    if (el) {
      el.style.transform = `translate3d(${v.w / 2}px,${v.h / 2}px,0) scale(${c.z}) translate3d(${-c.x}px,${-c.y}px,0)`;
      // v10: labels in the world read the zoom to keep a steady size on screen; only rewritten on a real change
      if (Math.abs(c.z / s.zVar - 1) > 0.04) {
        s.zVar = c.z;
        el.style.setProperty("--z", c.z.toFixed(3));
      }
    }
    h.current.onFrame?.(c, v);
  }, [s]);

  // will-change only while moving: Chrome does not re-raster a will-change layer when its scale changes,
  // so dropping it at rest keeps the art sharp at the final zoom.
  const settle = useCallback(() => {
    if (s.idle) clearTimeout(s.idle);
    s.idle = setTimeout(() => {
      s.idle = 0;
      s.moving = false;
      if (worldRef.current) {
        worldRef.current.style.willChange = "auto";
        delete worldRef.current.dataset.moving;
      }
      h.current.onSettle?.(s.cam, s.view);
    }, 150);
  }, [s]);

  const frame = useCallback(
    (now: number) => {
      const dt = s.last ? Math.min(48, Math.max(1, now - s.last)) : 16;
      s.last = now;
      let busy = false;
      let c = s.cam;
      if (s.dragTo) {
        // follow the pointer with a short ease (tau 40 ms): smooth like a heavy map, never laggy
        const t = s.dragTo, k = 1 - Math.exp(-dt / 40);
        c = { z: t.z, x: c.x + (t.x - c.x) * k, y: c.y + (t.y - c.y) * k };
        if (Math.abs(c.x - t.x) * c.z < 0.2 && Math.abs(c.y - t.y) * c.z < 0.2) {
          c = t;
          s.dragTo = null;
        } else busy = true;
      } else if (s.flight) {
        const r = flightAt(s.flight, now);
        c = clampCam(r.cam, s.view, plate, s.lim);
        if (r.done) s.flight = null;
        else busy = true;
      } else if (s.wheel) {
        // ease toward the wheel's target zoom in log space (tau 150 ms, v7: silkier), anchored at the cursor
        const k = 1 - Math.exp(-dt / 150);
        let z = Math.exp(Math.log(c.z) + (Math.log(s.wheel.z) - Math.log(c.z)) * k);
        const done = Math.abs(Math.log(s.wheel.z / z)) < 0.003;
        if (done) z = s.wheel.z;
        c = clampCam(zoomAround(c, s.view, s.wheel.sx, s.wheel.sy, z), s.view, plate, s.lim);
        if (done) s.wheel = null;
        else busy = true;
      } else if (s.spring) {
        // released past the edge: spring back (tau 120 ms)
        const t = clampCam(c, s.view, plate, s.lim);
        const k = 1 - Math.exp(-dt / 120);
        c = { z: t.z, x: c.x + (t.x - c.x) * k, y: c.y + (t.y - c.y) * k };
        if (Math.abs(c.x - t.x) * c.z < 0.3 && Math.abs(c.y - t.y) * c.z < 0.3) {
          c = t;
          s.spring = false;
        } else busy = true;
      } else if (s.inertia) {
        const raw = { z: c.z, x: c.x - (s.vel.vx * dt) / c.z, y: c.y - (s.vel.vy * dt) / c.z };
        c = clampCam(raw, s.view, plate, s.lim);
        if (c.x !== raw.x) s.vel.vx = 0;
        if (c.y !== raw.y) s.vel.vy = 0;
        const d = Math.exp(-dt / INERTIA_TAU);
        s.vel.vx *= d;
        s.vel.vy *= d;
        if (Math.hypot(s.vel.vx, s.vel.vy) < INERTIA_STOP) s.inertia = false;
        else busy = true;
      }
      s.cam = c;
      write();
      if (busy) s.raf = requestAnimationFrame(frame);
      else {
        s.raf = 0;
        s.last = 0;
        settle();
      }
    },
    [plate, s, settle, write],
  );

  const kick = useCallback(() => {
    if (!s.moving) {
      s.moving = true;
      if (worldRef.current) {
        worldRef.current.style.willChange = "transform";
        // v16.3: the city's little loops (ring, beacons, halos) pause while moving, so a zoom only moves pixels
        worldRef.current.dataset.moving = "1";
      }
    }
    if (s.idle) {
      clearTimeout(s.idle);
      s.idle = 0;
    }
    if (!s.raf) s.raf = requestAnimationFrame(frame);
  }, [frame, s]);

  const stopMotion = useCallback(() => {
    s.flight = null;
    s.wheel = null;
    s.inertia = false;
    s.spring = false;
    s.dragTo = null;
  }, [s]);

  // size, limits and the first view
  const measure = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    s.view = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
    s.phone = Math.min(r.width, r.height) <= 500;
    s.lim = limits(s.view, plate, s.phone);
    if (!s.ready) {
      s.ready = true;
      s.cam = initial(s.view, s.lim, s.phone);
    }
    s.cam = clampCam(s.cam, s.view, plate, s.lim);
    if (s.flight) s.flight = { ...s.flight, to: clampCam(s.flight.to, s.view, plate, s.lim) };
    write();
    settle();
  }, [initial, plate, s, settle, write]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // wheel must be a non-passive native listener to stop the page from scrolling or zooming
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // v17: in the landing page's demo the wheel scrolls the page; only a trackpad pinch (ctrl+wheel) zooms
      if (pinchOnly && !e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      const base = s.wheel?.z ?? s.cam.z;
      s.flight = null;
      s.inertia = false;
      s.spring = false;
      s.wheel = {
        z: clamp(base * Math.exp(-dy * 0.0016 * (e.ctrlKey ? 3 : 1)), s.lim.zMin, s.lim.zMax),
        sx: e.clientX - r.left,
        sy: e.clientY - r.top,
      };
      kick();
    };
    const stop = (e: Event) => e.preventDefault(); // Safari's own pinch-zoom
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", stop);
    el.addEventListener("gesturechange", stop);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", stop);
      el.removeEventListener("gesturechange", stop);
    };
  }, [kick, s, pinchOnly]);

  useEffect(
    () => () => {
      if (s.raf) cancelAnimationFrame(s.raf);
      if (s.idle) clearTimeout(s.idle);
    },
    [s],
  );

  const pos = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const startPinch = () => {
    const [a, b] = [...s.pointers.values()];
    const w = toWorld(s.cam, s.view, (a.x + b.x) / 2, (a.y + b.y) / 2);
    s.pinch = { d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), z0: s.cam.z, wx: w.x, wy: w.y };
    s.drag = null;
    stageRef.current?.classList.add(classes.dragging);
    h.current.onDragStart?.();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stageRef.current?.setPointerCapture?.(e.pointerId);
    const p = pos(e);
    s.pointers.set(e.pointerId, p);
    stopMotion();
    // a released rubber band snaps back at once if a new gesture starts
    s.cam = clampCam(s.cam, s.view, plate, s.lim);
    if (s.pointers.size === 2) startPinch();
    else if (s.pointers.size === 1) {
      s.drag = { moved: 0, raw: { ...s.cam }, dragging: false };
      s.samples = [{ t: performance.now(), x: p.x, y: p.y }];
      if (e.pointerType !== "mouse") h.current.onPress?.(p.x, p.y);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pos(e);
    const prev = s.pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === "mouse") h.current.onHover?.(p.x, p.y);
      return;
    }
    s.pointers.set(e.pointerId, p);
    if (s.pinch && s.pointers.size >= 2) {
      const [a, b] = [...s.pointers.values()];
      const z = clamp((s.pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y)) / s.pinch.d0, s.lim.zMin, s.lim.zMax);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      s.cam = clampCam({ z, x: s.pinch.wx - (mx - s.view.w / 2) / z, y: s.pinch.wy - (my - s.view.h / 2) / z }, s.view, plate, s.lim);
      kick();
      return;
    }
    const d = s.drag;
    if (!d) return;
    const dx = p.x - prev.x, dy = p.y - prev.y;
    d.moved += Math.abs(dx) + Math.abs(dy);
    s.samples.push({ t: performance.now(), x: p.x, y: p.y });
    if (s.samples.length > 24) s.samples.shift();
    if (d.moved <= TAP_SLOP) return;
    if (!d.dragging) {
      d.dragging = true;
      stageRef.current?.classList.add(classes.dragging);
      h.current.onDragStart?.();
    }
    d.raw = { z: d.raw.z, x: d.raw.x - dx / d.raw.z, y: d.raw.y - dy / d.raw.z };
    if (e.pointerType === "mouse") s.dragTo = rubber(d.raw, s.view, plate, s.lim);
    else s.cam = rubber(d.raw, s.view, plate, s.lim);
    kick();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const had = s.pointers.delete(e.pointerId);
    if (!had) return;
    const p = pos(e);
    if (s.pinch) {
      if (s.pointers.size >= 2) return;
      s.pinch = null;
      if (s.pointers.size === 1) {
        // the other finger keeps panning from here
        s.drag = { moved: TAP_SLOP + 1, raw: { ...s.cam }, dragging: true };
        s.samples = [];
      } else stageRef.current?.classList.remove(classes.dragging);
      settle();
      return;
    }
    const d = s.drag;
    s.drag = null;
    stageRef.current?.classList.remove(classes.dragging);
    if (!d) return;
    if (!d.dragging) {
      h.current.onTap?.(p.x, p.y, e.pointerType);
      return;
    }
    // a gliding mouse drag finishes its glide (frame loop), then springs back or coasts
    const end = s.dragTo ?? s.cam;
    const held = clampCam(end, s.view, plate, s.lim);
    if (held.x !== end.x || held.y !== end.y) {
      s.spring = true;
      kick();
      return;
    }
    const v = releaseVelocity(s.samples, performance.now());
    if (e.type !== "pointercancel" && Math.hypot(v.vx, v.vy) > INERTIA_STOP * 3) {
      s.vel = v;
      s.inertia = true;
      kick();
    } else settle();
  };

  const onPointerLeave = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && !s.pointers.size) h.current.onLeave?.();
  };

  // ---- programmatic camera ----
  const flyTo = useCallback(
    (to: Cam, dur?: number) => {
      stopMotion();
      s.flight = startFlight(s.cam, clampCam(to, s.view, plate, s.lim), s.view, performance.now(), dur);
      kick();
    },
    [kick, plate, s, stopMotion],
  );

  /** Zoom by a factor about a screen point (default: the centre), eased. */
  const zoomBy = useCallback(
    (f: number, sx = s.view.w / 2, sy = s.view.h / 2, dur = 280) => {
      const base = s.flight?.to ?? s.cam;
      const z = clamp(base.z * f, s.lim.zMin, s.lim.zMax);
      flyTo(zoomAround(base, s.view, sx, sy, z), dur);
    },
    [flyTo, s],
  );

  /** Arrow keys: a push that coasts out like a flick. */
  const push = useCallback(
    (dx: number, dy: number) => {
      s.flight = null;
      s.wheel = null;
      s.spring = false;
      s.vel = { vx: s.vel.vx * 0.5 + dx * KEY_PUSH, vy: s.vel.vy * 0.5 + dy * KEY_PUSH };
      s.inertia = true;
      kick();
    },
    [kick, s],
  );

  return {
    stageRef,
    worldRef,
    state: s,
    flyTo,
    zoomBy,
    push,
    bind: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onPointerLeave },
  };
}
