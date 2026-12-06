"use client";
// v17.1: the landing page's scroll animations, in one small observer. Anything marked data-reveal rises into place
// (with its own --d stagger) the first time it scrolls into view, and a data-count number counts up. People who ask
// for reduced motion get the page as it is, with nothing hidden.
import { useEffect } from "react";
import s from "./landing.module.css";

export default function Reveal() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-landing]");
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-reveal]")];
    // things already on screen show at once (no flash); the rest wait below the fold
    const vh = innerHeight;
    for (const el of items) if (el.getBoundingClientRect().top > vh * 0.92) el.classList.add(s.waiting);
    const count = (el: HTMLElement) => {
      for (const n of el.querySelectorAll<HTMLElement>("[data-count]")) {
        const to = Number(n.dataset.count) || 0, t0 = performance.now();
        const step = (t: number) => {
          const k = Math.min(1, (t - t0) / 1100);
          n.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    };
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.classList.add(s.in);
        el.classList.remove(s.waiting);
        count(el);
        io.unobserve(el);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
