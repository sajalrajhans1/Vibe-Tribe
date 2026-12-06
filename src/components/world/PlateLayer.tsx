"use client";

// The painted world (docs/world-v2-plan.md 7.3): L0 is always mounted under everything; sharper L1 tiles
// fade in over it once they have loaded, and stay mounted. v7: the outer city (one soft image, A22) lies under the
// plate, and the plate's rim fades into it, so the map runs on well past the detailed middle.
// v14: `plate` is district 1's plate or, once the city has grown, the wider district-2 plate.
import { memo, useRef, useState } from "react";
import { tileRect, tileUrl, type PlateInfo, type PlateLevel } from "@/lib/plate";
import OUTER from "@/lib/world-outer.json";
import styles from "./world.module.css";

function Tile({ p, l, c, r, onLoad }: { p: PlateInfo; l: PlateLevel; c: number; r: number; onLoad?: () => void }) {
  const [on, setOn] = useState(false);
  const t = tileRect(p, l, c, r);
  return (
    <picture>
      <source type="image/avif" srcSet={tileUrl(p, l, c, r, "avif")} />
      <img className={`${styles.tile} ${on || onLoad ? styles.tileOn : ""}`} src={tileUrl(p, l, c, r, "webp")} alt="" draggable={false}
        decoding="async" fetchPriority={onLoad ? "high" : undefined}
        onLoad={() => { setOn(true); onLoad?.(); }}
        // the server-rendered image may finish before React hydrates and attaches onLoad
        ref={onLoad ? (el) => { if (el?.complete && el.naturalWidth) onLoad(); } : undefined}
        // one world unit of overlap hides hairline seams between tiles
        style={{ left: t.x - 0.5, top: t.y - 0.5, width: t.w + 1, height: t.h + 1 }} />
    </picture>
  );
}

function PlateLayer({ plate, tiles, onBaseLoad }: { plate: PlateInfo; tiles: string[]; onBaseLoad: () => void }) {
  const [l0, l1] = plate.levels;
  const box = { x: plate.cx - plate.w / 2, y: plate.cy - plate.h / 2 };
  const ox = OUTER.cx - OUTER.w / 2, oy = OUTER.cy - OUTER.h / 2;
  // the base counts as loaded once every L0 tile is in
  const left = useRef(l0.cols * l0.rows);
  const baseOne = () => {
    if (--left.current <= 0) onBaseLoad();
  };
  const l0Keys: [number, number][] = [];
  for (let r = 0; r < l0.rows; r++) for (let c = 0; c < l0.cols; c++) l0Keys.push([c, r]);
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
      <div className={styles.plateRim} style={{ left: box.x, top: box.y, width: plate.w, height: plate.h }}>
        <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(${-box.x}px,${-box.y}px)` }}>
          {l0Keys.map(([c, r]) => <Tile key={`l0-${c}-${r}`} p={plate} l={l0} c={c} r={r} onLoad={baseOne} />)}
          {l1 &&
            tiles.map((k) => {
              const [c, r] = k.split("-").map(Number);
              return <Tile key={k} p={plate} l={l1} c={c} r={r} />;
            })}
        </div>
      </div>
    </>
  );
}

export default memo(PlateLayer);
