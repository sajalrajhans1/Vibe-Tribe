"use client";
// v16 UI kit: SVG icons (drawn here, no icon font), the liquid-glass capsule, the mac window, enter/exit presence.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import u from "./ui.module.css";

export { u };
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------- icons (24 x 24, 1.8 stroke, round caps: SF Symbols-like) ----------
const P: Record<string, React.ReactNode> = {
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chat: <path d="M4 12.5C4 8 7.6 5 12 5s8 3 8 7.5-3.6 7.5-8 7.5c-1.1 0-2.2-.2-3.2-.6L4 20l1.3-3.6C4.5 15.3 4 14 4 12.5z" />,
  send: <path d="M5 12l14-7-5 15-2.5-6.5L5 12z" />,
  plane: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z" />,
  people: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="17" cy="9.5" r="2.5" /><path d="M16 14.2c2.3-.2 4 1.3 4.6 4.3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  building: <><path d="M5 20V6.5L12 4v16M12 20V9l7 2.5V20M3 20h18" /><path d="M8 9h1M8 12h1M8 15h1M15 14h1M15 17h1" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  up: <path d="M12 4l7 8h-4v8H9v-8H5l7-8z" />,
  down: <path d="M12 20l-7-8h4V4h6v8h4l-7 8z" />,
  reply: <path d="M10 8L5 12.5 10 17M5.5 12.5H14c3 0 5 2 5 5V19" />,
  heart: <path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0112 7.4 4.3 4.3 0 0119.5 10c0 5.6-7.5 10-7.5 10z" />,
  bell: <><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15L6 16z" /><path d="M10 20.5a2 2 0 004 0" /></>,
  calendar: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4L6 18M18 18l-1.6-1.6M7.6 7.6L6 6" /></>,
  coin: <><circle cx="12" cy="12" r="8" /><path d="M14.8 9.2c-.5-.8-1.5-1.2-2.8-1.2-1.6 0-2.7.8-2.7 2s1 1.6 2.7 2 2.9.9 2.9 2.1-1.2 2-2.9 2c-1.4 0-2.5-.5-3-1.4M12 6.5V8M12 16v1.5" /></>,
  star: <path d="M12 3.8l2.5 5.2 5.6.7-4.1 3.9 1 5.6L12 16.6l-5 2.6 1-5.6-4.1-3.9 5.6-.7L12 3.8z" />,
  shield: <path d="M12 3.5l7 2.8v5.4c0 4.3-3 7.6-7 8.8-4-1.2-7-4.5-7-8.8V6.3l7-2.8z" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></>,
  link: <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />,
  pin: <><path d="M12 21s-6-5.4-6-11a6 6 0 0112 0c0 5.6-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></>,
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5s-1.1 6.1-3.6 8.5c-2.5-2.4-3.6-5.2-3.6-8.5S9.5 5.9 12 3.5z" /></>,
  edit: <path d="M5 19l1-4L15.5 5.5a2.1 2.1 0 013 3L9 18l-4 1z" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  block: <><circle cx="12" cy="12" r="8" /><path d="M6.5 6.5l11 11" /></>,
  video: <><rect x="3.5" y="6.5" width="12" height="11" rx="2.5" /><path d="M15.5 10.5l5-3v9l-5-3" /></>,
  arrow: <path d="M7 17L17 7M9 7h8v8" />,
  mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4.5 7l7.5 6 7.5-6" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" /></>,
  logout: <path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 16l-4-4 4-4M6 12h10" />,
  sparkle: <path d="M12 4l1.8 4.6L18.5 10l-4.7 1.6L12 16l-1.8-4.4L5.5 10l4.7-1.4L12 4zM18 16l.8 2 2 .8-2 .7-.8 2-.7-2-2-.7 2-.8.7-2z" />,
  laurel: <><path d="M12 20c-3.5-1-6-4.5-6-8.5 0-2 .5-3.8 1.5-5.3M12 20c3.5-1 6-4.5 6-8.5 0-2-.5-3.8-1.5-5.3" /><path d="M12 8.5l1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3L12 8.5z" /></>,
  message: <><path d="M4 6.5A2.5 2.5 0 016.5 4h11A2.5 2.5 0 0120 6.5v8a2.5 2.5 0 01-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 014 14.5v-8z" /></>,
  inbox: <path d="M4 13l2.5-7.5h11L20 13v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5zM4 13h4.5l1 2h5l1-2H20" />,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
};
export function Icon({ name, className, fill }: { name: keyof typeof P | string; className?: string; fill?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
    </svg>
  );
}
/** The blue verified tick (approved by the Vibe Tribe review). */
export function Verified({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cx(u.verified, className)} aria-label="Verified">
      <path fill="currentColor" d="M12 2.5l2.4 1.7 2.9-.2 1 2.8 2.4 1.7-.8 2.8.8 2.8-2.4 1.7-1 2.8-2.9-.2L12 21.5l-2.4-1.7-2.9.2-1-2.8-2.4-1.7.8-2.8-.8-2.8 2.4-1.7 1-2.8 2.9.2z" />
      <path d="M8 12.2l2.7 2.7L16.2 9.4" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Zero-style liquid glass: the capsule plus its seven stacked light layers. */
export function Glass({ as = "div", className, dark, children, ...rest }: { as?: "div" | "button"; className?: string; dark?: boolean; children?: React.ReactNode } & React.HTMLAttributes<HTMLElement> & { disabled?: boolean; type?: string }) {
  const Tag = as as "div";
  return (
    // v16.5: light glass: a near-solid frosted fill with its bright rim, no live blur or blend layers (those redraw every
    // frame while the city moves underneath)
    <Tag className={cx(u.glass, dark && u.glassDark, className)} {...(rest as React.HTMLAttributes<HTMLDivElement>)}>
      {children}
    </Tag>
  );
}

/** Keeps something mounted while it animates out: [mounted, leaving]. */
export function usePresence(open: boolean, ms = 320): [boolean, boolean] {
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      setLeaving(false);
      return;
    }
    if (!mounted) return;
    setLeaving(true);
    const t = setTimeout(() => {
      setMounted(false);
      setLeaving(false);
    }, ms);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return [mounted, leaving];
}

export type NavItem = { id: string; label: string; icon?: string; img?: string; count?: number | string } | { group: string };

/** A full-screen mac window over the city: a sidebar (Finder-like) and the page, with a close X at the top right. */
export function Window({ open, onClose, head, nav, active, onNav, foot, children, label }: {
  open: boolean; onClose: () => void; head?: React.ReactNode; nav?: NavItem[]; active?: string; onNav?: (id: string) => void;
  foot?: React.ReactNode; children: React.ReactNode; label: string;
}) {
  const [mounted, leaving] = usePresence(open, 300);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!mounted) return null;
  return (
    <div className={cx(u.root, u.scrim, leaving && u.scrimOut)} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={u.sheet} role="dialog" aria-modal aria-label={label} ref={ref} tabIndex={-1}>
        {nav && (
          <nav className={u.side}>
            {head}
            {nav.map((n, i) =>
              "group" in n ? (
                <div key={`g${i}`} className={u.navGroup}>{n.group}</div>
              ) : (
                <button key={n.id} className={cx(u.navItem, active === n.id && u.navOn)} onClick={() => onNav?.(n.id)}>
                  {n.img ? <img src={n.img} alt="" /> : n.icon ? <Icon name={n.icon} /> : null}
                  {n.label}
                  {n.count !== undefined && n.count !== 0 && <em>{n.count}</em>}
                </button>
              ),
            )}
            {foot && <div className={u.sideFoot}>{foot}</div>}
          </nav>
        )}
        <div className={u.main}>
          <button className={u.close} onClick={onClose} aria-label="Close"><Icon name="close" /></button>
          {children}
        </div>
      </div>
    </div>
  );
}

export function Head({ title, sub, onBack, right }: { title: React.ReactNode; sub?: React.ReactNode; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <div className={u.mainHead}>
      {onBack && <button className={u.back} onClick={onBack} aria-label="Back"><Icon name="back" /></button>}
      <div className="grow" style={{ flex: 1, minWidth: 0 }}>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={cx(u.toggle, on && u.toggleOn)} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

/** macOS segmented control: one white thumb glides to the picked segment (measured, so uneven labels work). */
export function Seg<T extends string>({ value, options, onChange, inline }: { value: T; options: [T, string][]; onChange: (v: T) => void; inline?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const i = Math.max(0, options.findIndex(([v]) => v === value));
  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current?.querySelectorAll("button")[i] as HTMLButtonElement | undefined;
      if (el) setThumb({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [i, options.length, options.map((o) => o[1]).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className={cx(u.seg, inline && u.segInline)} role="tablist">
      <span className={u.segThumb} aria-hidden style={thumb ? { width: thumb.w, transform: `translateX(${thumb.x}px)` } : { opacity: 0 }} />
      {options.map(([v, l]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? u.segOn : undefined} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Empty({ img, title, children }: { img?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className={u.empty}>
      {img && <img src={img} alt="" />}
      <b>{title}</b>
      {children}
    </div>
  );
}

export function Spinner() {
  return <div className={u.loading}><span className={u.spin} /></div>;
}

/** Reads a picked file as a data URL (for avatar and banner uploads). */
export function readFile(f: File): Promise<string> {
  return new Promise((ok, no) => {
    if (f.size > 6 * 1024 * 1024) return no(new Error("That picture is over 6 MB."));
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(new Error("Couldn't read that file."));
    r.readAsDataURL(f);
  });
}

export const fmtDate = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(undefined, o);
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
