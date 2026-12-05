import Link from "next/link";
import s from "./member.module.css";

/** The frame every member page shares: a softened city behind, a top bar, one glass sheet. */
export default function Shell({ children, narrow, right }: { children: React.ReactNode; narrow?: boolean; right?: React.ReactNode }) {
  return (
    <main className={s.page}>
      <div className={`${s.top} ${narrow ? s.narrow : ""}`}>
        <Link className={s.brand} href="/">
          <span aria-hidden style={{ color: "#1fbf6b" }}>◆</span> Vibe Tribe
        </Link>
        {right && <div className={s.row}>{right}</div>}
      </div>
      <section className={`${s.sheet} ${narrow ? s.narrow : ""}`}>{children}</section>
    </main>
  );
}
