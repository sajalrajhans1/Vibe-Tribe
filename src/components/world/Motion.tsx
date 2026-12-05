"use client";

// Light overlays over the painted plate (v6: the city has no open water and no pulse any more):
// - Glow: the light around a building's base when it is hovered or in focus, and always around an open plot.
// All of it stays still when the visitor prefers reduced motion (world.module.css).
import { memo } from "react";
import styles from "./world.module.css";

// ---------- base glow ----------

/** A soft ring of light on the ground around a building's plinth: hw/hh are the diamond's half sizes. */
export const BaseGlow = memo(function BaseGlow({ x, y, hw, hh, z, color, steady, soft }: {
  x: number; y: number; hw: number; hh: number; z: number; color: string; steady?: boolean; soft?: boolean;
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
    </svg>
  );
});
