"use client";
// v18.12: the guided tour. Eight steps with the mascot that walk through the city's main features, pointing at the real
// buttons. It opens by itself the first time someone visits (guests, a judge's first sign-in on that browser, new
// members), can be skipped at any step, and can be watched again from Your Profile ("Take the tour").
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import t from "./tour.module.css";

type Step = { target?: string; img: string; title: string; text: string };

const steps = (signedIn: boolean): Step[] => [
  { img: "wave", title: "Welcome to Vibe Tribe!", text: "I'm your guide. This is a living city where every building is a real project made by real builders. Let me show you around: it takes a minute." },
  { img: "guide", title: "Explore the city", text: "Drag to move around and scroll or pinch to zoom. Click any building to open its project." },
  { target: "browse", img: "guide", title: "Browse every project", text: "See all the projects as a list. Sort by reputation, newest or biggest community, or filter by category." },
  { target: "browse", img: "think", title: "Project pages", text: "Each project has its own page: what it does, the team, a discussion, upvotes and a reputation score. Join a project's community to follow it." },
  { target: "chat", img: "laptop", title: "Chat with everyone", text: "Talk in the city-wide chat, or in each project's own community chat." },
  { target: "hub", img: "build", title: "The Community Hub", text: "Find other builders, add friends, set up your profile and check your reputation." },
  { target: "messages", img: "send", title: "Messages and meetings", text: "Send private messages to your friends and join live meetings." },
  {
    target: "primary",
    img: "party",
    title: signedIn ? "Add your project" : "Join and add your project",
    text: signedIn
      ? "Put your own building in the city. Let your AI agent do everything, or do it yourself in 4 short screens. You can watch this tour again from Your Profile."
      : "Make a free account, then put your own building in the city: your AI agent can do it all for you. You can watch this tour again any time.",
  },
];

/** The browser remembers who has seen the tour (a guest, or each account). */
export const tourKey = (id: string | null) => `vt-tour-v1:${id ?? "guest"}`;
/** Opens the tour from anywhere (Your Profile's "Take the tour"). */
export const startTour = () => window.dispatchEvent(new Event("vt-tour"));

type Box = { x: number; y: number; w: number; h: number };

export default function Tour({ ready, userId, busy }: { ready: boolean; userId: string | null; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const list = steps(!!userId);
  const step = list[i];
  const target = step.target;

  // the first visit: open by itself once the city is ready and nothing else is open
  useEffect(() => {
    if (!ready || busy) return;
    let seen = true;
    try {
      seen = !!localStorage.getItem(tourKey(userId));
    } catch {}
    if (seen) return;
    // fetch the tour's mascots while we wait, so every step shows its picture at once
    for (const s of new Set(steps(false).map((x) => x.img))) new Image().src = `/ui/mascot-${s}.webp`;
    const id = setTimeout(() => {
      setI(0);
      setOpen(true);
    }, 2200);
    return () => clearTimeout(id);
  }, [ready, busy, userId]);

  useEffect(() => {
    const go = () => {
      setI(0);
      setOpen(true);
    };
    window.addEventListener("vt-tour", go);
    return () => window.removeEventListener("vt-tour", go);
  }, []);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(tourKey(userId), new Date().toISOString());
    } catch {}
    setOpen(false);
  }, [userId]);

  // find the button this step points at, and follow it if the window changes size
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = target ? document.querySelector<HTMLElement>(`[data-tour="${target}"]`) : null;
      if (!el) return setBox(null);
      const r = el.getBoundingClientRect();
      setBox({ x: r.left - 8, y: r.top - 8, w: r.width + 16, h: r.height + 16 });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, target]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, list.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, finish, list.length]);

  if (!open) return null;
  const last = i === list.length - 1;

  // the card sits next to the highlighted button, or in the middle when there is none
  let pos: React.CSSProperties = {};
  if (box) {
    const vw = window.innerWidth, vh = window.innerHeight, cw = Math.min(380, vw - 24);
    const below = box.y + box.h / 2 < vh / 2;
    const left = Math.min(Math.max(12, box.x + box.w / 2 - cw / 2), vw - cw - 12);
    pos = below ? { top: box.y + box.h + 14, left, width: cw } : { bottom: vh - box.y + 14, left, width: cw };
  }

  return (
    <div className={t.layer} role="dialog" aria-modal="true" aria-label="Guided tour">
      {box ? (
        <div className={t.hole} style={{ left: box.x, top: box.y, width: box.w, height: box.h }} />
      ) : (
        <div className={t.dim} />
      )}
      <div className={`${t.card} ${box ? "" : t.center}`} style={pos} key={i}>
        <img className={t.mascot} src={`/ui/mascot-${step.img}.webp`} alt="" />
        <div className={t.body}>
          <small className={t.count}>Step {i + 1} of {list.length}</small>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
          <div className={t.dots} aria-hidden>
            {list.map((_, n) => <i key={n} className={n === i ? t.on : n < i ? t.done : undefined} />)}
          </div>
          <div className={t.row}>
            {!last && <button type="button" className={t.skip} onClick={finish}>Skip tour</button>}
            <span className={t.grow} />
            {i > 0 && <button type="button" className={t.back} onClick={() => setI(i - 1)}>Back</button>}
            <button type="button" className={t.next} onClick={() => (last ? finish() : setI(i + 1))} autoFocus>
              {last ? "Let's go!" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
