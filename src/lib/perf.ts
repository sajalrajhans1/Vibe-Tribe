// Device tier (docs/world-v2-plan.md 7.1): "low" loads less and skips expensive effects.
export type Tier = "low" | "high";

export function tier(): Tier {
  if (typeof window === "undefined") return "high";
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (window.matchMedia("(pointer: coarse)").matches) return "low";
  if ((n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4 || n.connection?.saveData) return "low";
  return "high";
}

/** Screen px per CSS px that is worth loading art for: full DPR on the high tier, at most 1.5 on the low tier. */
export function dprFor(t: Tier) {
  const d = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  return t === "low" ? Math.min(d, 1.5) : Math.min(d, 2);
}
