"use client";

// The panel's chrome, drawn over the city (v9: no custom cursor, the system one is used):
// - Grain: a fine film grain over everything.
import { memo } from "react";
import styles from "./world.module.css";

// film grain: fractal noise rendered once by the browser and tiled
const NOISE =
  `url("data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n' x='0' y='0' width='100%' height='100%'>" +
      "<feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/>" +
      "</filter><rect width='240' height='240' filter='url(#n)'/></svg>",
  )}")`;

export const Grain = memo(function Grain() {
  return (
    <div className={styles.grain} aria-hidden>
      <div style={{ backgroundImage: NOISE }} />
    </div>
  );
});
