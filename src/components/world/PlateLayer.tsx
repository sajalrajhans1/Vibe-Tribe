"use client";

// The painted world (docs/world-v2-plan.md 7.3): L0 is always mounted under everything; sharper L1 tiles
// fade in over it once they have loaded, and stay mounted. v7: the outer city (one soft image, A22) lies under the
// plate, and the plate's rim fades into it, so the map runs on well past the detailed middle.
import { memo, useState } from "react";
import { PLATE, tileRect, tileUrl, type PlateLevel } from "@/lib/plate";
import OUTER from "@/lib/world-outer.json";
import styles from "./world.module.css";

function Tile({ l, c, r }: { l: PlateLevel; c: number; r: number }) {
  const [on, setOn] = useState(false);
  const t = tileRect(l, c, r);
  return (
    <picture>
      <source type="image/avif" srcSet={tileUrl(l, c, r, "avif")} />
      <img className={`${styles.tile} ${on ? styles.tileOn : ""}`} src={tileUrl(l, c, r, "webp")} alt="" draggable={false}
        decoding="async" onLoad={() => setOn(true)}
        // one world unit of overlap hides hairline seams between tiles
        style={{ left: t.x - 0.5, top: t.y - 0.5, width: t.w + 1, height: t.h + 1 }} />
    </picture>
  );
}

function PlateLayer({ tiles, onBaseLoad }: { tiles: string[]; onBaseLoad: () => void }) {
  const [l0, l1] = PLATE.levels;
  const base = tileRect(l0, 0, 0);
  const ox = OUTER.cx - OUTER.w / 2, oy = OUTER.cy - OUTER.h / 2;
  return (
    <>
      {[0, 1].map((i) => (
        <picture key={i}>
          <source type="image/avif" srcSet={`/world/outer-${i}.avif?v=${OUTER.v}`} />
          <img className={styles.plate} src={`/world/outer-${i}.webp?v=${OUTER.v}`} alt="" draggable={false} decoding="async"
            // half a unit of overlap hides the seam between the halves
            style={{ left: ox + (i * OUTER.w) / 2 - i * 0.5, top: oy, width: OUTER.w / 2 + 0.5, height: OUTER.h }} />
        </picture>
      ))}
      {/* the detailed plate, its rim feathered into the outer city */}
      <div className={styles.plateRim} style={{ left: base.x, top: base.y, width: base.w, height: base.h }}>
        <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(${-base.x}px,${-base.y}px)` }}>
      <picture>
        <source type="image/avif" srcSet={tileUrl(l0, 0, 0, "avif")} />
        <img className={styles.plate} src={tileUrl(l0, 0, 0, "webp")} alt="" draggable={false} fetchPriority="high"
          onLoad={onBaseLoad}
          // the server-rendered image may finish before React hydrates and attaches onLoad
          ref={(el) => {
            if (el?.complete && el.naturalWidth) onBaseLoad();
          }}
          style={{ left: base.x, top: base.y, width: base.w, height: base.h }} />
      </picture>
      {l1 &&
        tiles.map((k) => {
          const [c, r] = k.split("-").map(Number);
          return <Tile key={k} l={l1} c={c} r={r} />;
        })}
        </div>
      </div>
    </>
  );
}

export default memo(PlateLayer);
