"use client";

// v16.3: coming back to the tab plays the screen's come-in again: every entrance animation that has already finished
// (HUD, windows, panels, the sign-in screen...) restarts from its first frame. Loops, exits (reverse) and anything still
// running are left alone, and nothing replays for people who ask for reduced motion.
import { useEffect } from "react";

export default function ReplayEntrances() {
  useEffect(() => {
    const replay = () => {
      if (document.visibilityState !== "visible") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      for (const a of document.getAnimations()) {
        if (!(a instanceof CSSAnimation) || a.playState !== "finished") continue;
        const t = a.effect?.getTiming();
        if (!t || t.iterations === Infinity || t.direction === "reverse" || /out/i.test(a.animationName)) continue;
        a.currentTime = 0;
        a.play();
      }
    };
    document.addEventListener("visibilitychange", replay);
    return () => document.removeEventListener("visibilitychange", replay);
  }, []);
  return null;
}
