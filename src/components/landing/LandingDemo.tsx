"use client";
// v17: the live city on the landing page. Mounted only when it scrolls near, so the page's first view stays light;
// World's demo mode is drag and pinch only (no HUD, nothing opens, the wheel scrolls the page).
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { PublicRoom } from "@/lib/types";
import s from "./landing.module.css";

const World = dynamic(() => import("@/components/world/World"), { ssr: false });

export default function LandingDemo({ rooms, open }: { rooms: PublicRoom[]; open: [number, number][] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setOn(true);
        io.disconnect();
      }
    }, { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={s.demo} aria-label="The live Vibe Tribe city. Drag to look around.">
      {on && <World rooms={rooms} openCells={open} demo />}
    </div>
  );
}
