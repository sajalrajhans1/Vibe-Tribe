"use client";

// The painted world (docs/world-v2-plan.md 7.3): L0 is always mounted under everything; sharper L1 tiles
// fade in over it once they have loaded, and stay mounted. v7: the outer city (one soft image, A22) lies under the
// plate, and the plate's rim fades into it, so the map runs on well past the detailed middle.
// v14: `plate` is district 1's plate or, once the city has grown, the wider district-2 plate.
import { memo, useRef, useState } from "react";
import { tileBox, tileUrl, type PlateInfo, type PlateLevel } from "@/lib/plate";
import OUTER from "@/lib/world-outer.json";
import styles from "./world.module.css";

function Tile({ p, l, c, r, onLoad }: { p: PlateInfo; l: PlateLevel; c: number; r: number; onLoad?: () => void }) {
  const [on, setOn] = useState(false);
  const t = tileBox(p, l, c, r);
  return (
    <picture>
      <source type="image/avif" srcSet={tileUrl(p, l, c, r, "avif")} />
      <img className={`${styles.tile} ${on || onLoad ? styles.tileOn : ""}`} src={tileUrl(p, l, c, r, "webp")} alt="" draggable={false}
        decoding="async" fetchPriority={onLoad ? "high" : undefined}
        onLoad={() => { setOn(true); onLoad?.(); }}
        // the server-rendered image may finish before React hydrates and attaches onLoad
        ref={onLoad ? (el) => { if (el?.complete && el.naturalWidth) onLoad(); } : undefined}
        // v16.2: tiles overlap by their bleed and fade over it (no seams); older tiles keep one unit of overlap
        style={{ left: t.x, top: t.y, width: t.w, height: t.h, ...(t.mask && { maskImage: t.mask, WebkitMaskImage: t.mask, maskComposite: "intersect", WebkitMaskComposite: "source-in" }) }} />
    </picture>
  );
}

function PlateLayer({ plate, tiles, onBaseLoad }: { plate: PlateInfo; tiles: string[]; onBaseLoad: () => void }) {
  const l0 = plate.levels[0];
  const byId = new Map(plate.levels.map((l) => [l.id, l]));
  // v15: a plate wider than the outer city has nothing under its rim, so it is drawn whole
  const solid = plate.w > OUTER.w;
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
      <div className={solid ? styles.plateSolid : styles.plateRim} style={{ left: box.x, top: box.y, width: plate.w, height: plate.h }}>
        <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(${-box.x}px,${-box.y}px)` }}>
          {l0Keys.map(([c, r]) => <Tile key={`l0-${c}-${r}`} p={plate} l={l0} c={c} r={r} onLoad={baseOne} />)}
          {/* sharper tiles (keys "<level id>/c-r"), coarser levels first so finer ones land on top */}
          {tiles
            .map((k) => { const i = k.lastIndexOf("/"); return { k, l: byId.get(k.slice(0, i)), cr: k.slice(i + 1).split("-").map(Number) }; })
            .filter((t) => t.l && t.l !== l0)
            .sort((a, b) => a.l!.pxPerUnit - b.l!.pxPerUnit)
            .map((t) => <Tile key={t.k} p={plate} l={t.l!} c={t.cr[0]} r={t.cr[1]} />)}
        </div>
      </div>
    </>
  );
}

export default memo(PlateLayer);
