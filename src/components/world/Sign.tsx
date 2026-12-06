"use client";

// v14: the rooftop sign of a starter building. The sprite's sign panel is measured at build time (art.sign: three
// corners in art pixels); this draws the member's logo, or their initials in their brand colour, onto that panel
// with the same skew, so a member without art of their own still gets a building that says who lives there.
import { memo, useState } from "react";
import type { RoomArt } from "@/lib/types";
import styles from "./world.module.css";

type Box = { left: number; top: number; width: number; height: number };

const initials = (name: string) =>
  name
    .replace(/[^\p{L}\p{N}\s.-]/gu, "")
    .split(/[\s.-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

function Sign({ art, box, name, logo, accent, delay }: { art: RoomArt; box: Box; name: string; logo?: string; accent: string; delay?: number }) {
  const [broken, setBroken] = useState(false);
  const g = art.sign;
  if (!g) return null;
  // art pixels -> world units
  const kx = box.width / art.w, ky = box.height / art.h;
  const P = (x: number, y: number) => [box.left + x * kx, box.top + y * ky] as const;
  const [ax, ay] = P(g.x0, g.y0), [bx, by] = P(g.x1, g.y1), [cx, cy] = P(g.x2, g.y2);
  // a 100 x 100 panel mapped onto the sign's parallelogram, inset a little inside its frame
  const U = 100, inset = 0.05;
  const m = [(bx - ax) / U, (by - ay) / U, (cx - ax) / U, (cy - ay) / U];
  const ox = ax + (bx - ax) * inset + (cx - ax) * inset, oy = ay + (by - ay) * inset + (cy - ay) * inset;
  const k = 1 - 2 * inset;
  const showLogo = !!logo && !broken;
  return (
    <div className={styles.sign}
      style={{
        transform: `matrix(${m[0] * k},${m[1] * k},${m[2] * k},${m[3] * k},${ox},${oy})`,
        ["--accent" as string]: accent,
        ...(delay !== undefined && { animationDelay: `${delay}ms` }),
      }}>
      {showLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" draggable={false} referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <span>{initials(name)}</span>
      )}
    </div>
  );
}

export default memo(Sign);
