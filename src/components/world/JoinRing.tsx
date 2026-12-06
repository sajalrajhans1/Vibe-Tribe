"use client";

// The JOIN VIBE TRIBE ring: big upright letters that circle the Tribe Center tower like a carousel.
// Real CSS 3D: every letter is a card standing on a horizontal circle (rotateY, then translateZ), the circle is
// tilted to the map's 30 degree view and spins on the compositor, so no script runs per frame.
// It is drawn twice and clipped at the circle's centre line: the back half sits behind the tower (showing the
// letters from behind, mirrored, like the real thing), the front half passes in front of it.
import { memo, useEffect, useMemo, useState } from "react";
import styles from "./world.module.css";

/** Centre of the circle on screen (world units), its radius, and the stacking order of each half. */
export type Ring = { cx: number; cy: number; r: number };

const PHRASE = "JOIN VIBE TRIBE ✦ ";
// v16: once you're signed in the ring reads VIBE CENTER (same letter size, spread a little wider around the circle)
export const SIGNED_IN_PHRASE = "VIBE CENTER ✦ ";
const REPS = 2;
const SPACE = 0.05; // extra space between letters, in em
// Inter Black advance widths (em), used to size the letters before the font can be measured
const EM: Record<string, number> = { C: 0.7, J: 0.56, O: 0.8, I: 0.3, N: 0.76, " ": 0.3, V: 0.74, B: 0.7, E: 0.6, T: 0.66, R: 0.7, "✦": 0.86 };
const TEXT = PHRASE.repeat(REPS);

/** Font size that makes the phrase, REPS times, go once around a circle of radius r. */
export function ringFont(r: number) {
  const em = [...TEXT].reduce((a, c) => a + (EM[c] ?? 0.7) + SPACE, 0);
  return (2 * Math.PI * r) / em;
}

function JoinRing({ ring, back, front, hot, phrase = PHRASE }: { ring: Ring; back: number; front: number; hot: boolean; phrase?: string }) {
  const font = ringFont(ring.r);
  const text = phrase.repeat(REPS);
  const [widths, setWidths] = useState<number[] | null>(null);

  // measure the real glyphs once the font is in, so the letters are evenly spaced
  useEffect(() => {
    let off = false;
    document.fonts?.ready.then(() => {
      if (off) return;
      const probe = document.createElement("span");
      probe.className = styles.ringChar;
      document.body.appendChild(probe);
      const family = getComputedStyle(probe).fontFamily;
      probe.remove();
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return;
      ctx.font = `900 100px ${family}`;
      setWidths([...text].map((c) => ctx.measureText(c).width / 100));
    });
    return () => {
      off = true;
    };
  }, [text]);

  const letters = useMemo(() => {
    const em = [...text].map((c, i) => (widths?.length === text.length ? widths[i] : EM[c] ?? 0.7) + SPACE);
    const total = em.reduce((a, b) => a + b, 0);
    let at = 0;
    return [...text].map((c, i) => {
      const mid = at + em[i] / 2;
      at += em[i];
      return { c, w: em[i] * font, a: (mid / total) * 360 };
    });
  }, [widths, font, text]);

  const W = 2 * ring.r + 2 * font, H = ring.r + 2.2 * font;
  const half = (side: "back" | "front") => (
    <div className={`${styles.ringClip} ${side === "back" ? styles.ringBack : ""} ${hot ? styles.ringHot : ""}`} aria-hidden
      style={{ left: ring.cx - W / 2, top: side === "back" ? ring.cy - H / 2 : ring.cy, width: W, height: H / 2, zIndex: side === "back" ? back : front }}>
      <div className={styles.ringScene} style={{ left: W / 2, top: side === "back" ? H / 2 : 0 }}>
        {letters.map((l, i) =>
          l.c === " " ? null : (
            <span key={i} className={styles.ringChar}
              style={{ width: l.w, height: font, marginLeft: -l.w / 2, marginTop: -font / 2, fontSize: font, transform: `rotateY(${l.a.toFixed(2)}deg) translateZ(${ring.r}px)` }}>
              {l.c}
            </span>
          ),
        )}
      </div>
    </div>
  );
  return (
    <>
      {half("back")}
      {half("front")}
    </>
  );
}

export default memo(JoinRing);
