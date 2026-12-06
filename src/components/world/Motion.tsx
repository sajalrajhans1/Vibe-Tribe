"use client";

// Light overlays over the painted plate (v6: the city has no open water and no pulse any more):
// - Glow: the light around a building's base when it is hovered or in focus, and always around an open plot.
// All of it stays still when the visitor prefers reduced motion (world.module.css).
import { memo } from "react";
import type { Motion } from "@/lib/types";
import styles from "./world.module.css";

// ---------- base glow ----------

/** A soft ring of light on the ground around a building's plinth: hw/hh are the diamond's half sizes. */
export const BaseGlow = memo(function BaseGlow({ x, y, hw, hh, z, color, steady, soft, ants }: {
  x: number; y: number; hw: number; hh: number; z: number; color: string; steady?: boolean; soft?: boolean; ants?: boolean;
}) {
  const pad = 80;
  const W = 2 * (hw + pad), H = 2 * (hh + pad);
  const d = `M0 ${-hh} L${hw} 0 L0 ${hh} L${-hw} 0Z`;
  return (
    <svg className={`${styles.glow} ${steady ? styles.glowSteady : ""} ${soft ? styles.glowSoft : ""}`} aria-hidden viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`}
      style={{ left: x - W / 2, top: y - H / 2, width: W, height: H, zIndex: z, ["--glow" as string]: color }}>
      <defs>
        <filter id="vt-glow-blur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <radialGradient id="vt-glow-fill">
          <stop offset="0.55" stopColor={color} stopOpacity="0" />
          <stop offset="1" stopColor={color} stopOpacity="0.5" />
        </radialGradient>
      </defs>
      <path d={d} fill="url(#vt-glow-fill)" />
      <path d={d} fill="none" stroke={color} strokeWidth="46" filter="url(#vt-glow-blur)" opacity="0.95" />
      <path d={d} fill="none" stroke="#fff" strokeWidth="7" strokeLinejoin="round" opacity="0.9" />
      {/* an open plot under the pointer: marching ants around its edge */}
      {ants && <path d={d} className={styles.ants} fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" />}
    </svg>
  );
});

// ---------- v14 motion bonus (brief p8): a light effect each member picks for their building ----------

/** Drawn at the top of the building; `w` is the sprite's width in world units so every effect scales with its room. */
export const RoomMotion = memo(function RoomMotion({ kind, x, y, w, color }: {
  kind: Motion; x: number; y: number; w: number; color: string;
}) {
  if (kind === "none") return null;
  const s = Math.max(1, w / 300); // effects are drawn for a 300-unit-wide building, so they read from the overview
  const style = { left: x, top: y, ["--s" as string]: s, ["--fx" as string]: color } as React.CSSProperties;
  if (kind === "beacon") return <div className={`${styles.fx} ${styles.beacon}`} style={style} aria-hidden />;
  if (kind === "steam") return <div className={`${styles.fx} ${styles.steam}`} style={style} aria-hidden><i /><i /><i /></div>;
  if (kind === "signal")
    return (
      <svg className={`${styles.fx} ${styles.signal}`} style={style} viewBox="-60 -60 120 70" aria-hidden>
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M${-20 - i * 18} ${-4 - i * 8} Q0 ${-30 - i * 22} ${20 + i * 18} ${-4 - i * 8}`} style={{ animationDelay: `${i * 0.45}s` }} />
        ))}
        <circle cx="0" cy="2" r="5" />
      </svg>
    );
  // sparkle: four-point stars around the top of the building, twinkling out of step
  return (
    <svg className={`${styles.fx} ${styles.sparkle}`} style={style} viewBox="-130 -120 260 200" aria-hidden>
      {[[-92, -20, 1], [70, -70, 0.8], [104, 34, 0.6], [-40, -96, 0.55]].map(([sx, sy, k], i) => (
        <path key={i} transform={`translate(${sx} ${sy}) scale(${k})`} style={{ animationDelay: `${i * 0.6}s` }}
          d="M0-22C2-6 6-2 22 0C6 2 2 6 0 22C-2 6-6 2-22 0C-6-2-2-6 0-22Z" />
      ))}
    </svg>
  );
});

// [top %, width %, seconds to cross, how far along it starts]
const CLOUDS = [[4, 34, 150, 0.1], [30, 26, 120, 0.55], [52, 38, 170, 0.8], [70, 24, 130, 0.3]] as const;

/** Soft cloud shadows drifting slowly across the city (high tier only): one layer, moved by transform. */
export const CloudShadows = memo(function CloudShadows({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <div className={styles.clouds} style={{ left: x, top: y, width: w, height: h }} aria-hidden>
      {CLOUDS.map(([top, size, secs, at], i) => (
        <i key={i} style={{ top: `${top}%`, width: `${size}%`, height: `${size * 0.9}%`, animationDuration: `${secs}s`, animationDelay: `${-at * secs}s` }} />
      ))}
    </div>
  );
});
