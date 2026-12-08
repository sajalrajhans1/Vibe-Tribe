import Link from "next/link";
import s from "./member.module.css";

/** The frame every member page shares: a softened city behind, a top bar, one glass sheet. */
// v18.8: brand={false} hides the Vibe Tribe pill; close="/city" puts a × on the sheet's corner that leaves the page
export default function Shell({ children, narrow, right, brand = true, close, title }: { children: React.ReactNode; narrow?: boolean; right?: React.ReactNode; brand?: boolean; close?: string; title?: string }) {
  return (
    <main className={s.page}>
      {(brand || right) && <div className={`${s.top} ${narrow ? s.narrow : ""}`}>
        {brand ? (
          <Link className={s.brand} href="/">
            <span aria-hidden style={{ color: "#1fbf6b" }}>◆</span> Vibe Tribe
          </Link>
        ) : <span />}
        {right && <div className={s.row}>{right}</div>}
      </div>}
      <section className={`${s.sheet} ${narrow ? s.narrow : ""} ${close ? s.mac : ""}`}>
        {close && (
          <div className={s.titlebar}>
            {title && <span className={s.wintitle}>{title}</span>}
            <Link className={s.winclose} href={close} aria-label="Close" title="Close">
              <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
            </Link>
          </div>
        )}
        {children}
      </section>
    </main>
  );
}
