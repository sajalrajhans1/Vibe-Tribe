"use client";

// v14: Vibe Tribe is played sideways, like a mobile game. On a phone or tablet held upright a full-screen card asks
// people to turn it; where the browser allows (Android Chrome), "Play full screen" goes full screen and locks
// landscape. On touch screens held sideways, a small button offers full screen to hide the browser bars.
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import s from "./RotateGate.module.css";

type LockableOrientation = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

async function playFullScreen() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as LockableOrientation | undefined)?.lock?.("landscape");
  } catch {
    // not allowed here (iOS Safari, desktop): turning the phone still works
  }
}

export default function RotateGate() {
  const [canFull, setCanFull] = useState(false);
  const [isFull, setIsFull] = useState(false);
  // the full-screen button belongs to the city (and its share links); member pages keep their own top bar
  const path = usePathname();
  const inCity = path === "/city" || path.startsWith("/p/");
  // v17: the landing page reads fine held upright, so it never asks to turn the phone
  useEffect(() => {
    setCanFull(!!document.fullscreenEnabled && matchMedia("(pointer: coarse)").matches);
    const on = () => setIsFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  if (path === "/") return null;
  return (
    <>
      <div className={s.gate} role="dialog" aria-modal="true" aria-label="Turn your phone sideways">
        <div className={s.phone} aria-hidden>
          <i />
        </div>
        <h2>Turn your phone sideways</h2>
        <p>Vibe Tribe is a city you explore in landscape, like a game.</p>
        {canFull && (
          <button className={s.play} onClick={playFullScreen}>
            Play full screen
          </button>
        )}
      </div>
      {canFull && !isFull && inCity && (
        <button className={s.full} onClick={playFullScreen} aria-label="Full screen" title="Full screen">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </>
  );
}
