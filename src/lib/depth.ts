// One depth key for everything in the world layer (docs/world-v2-plan.md 5.4):
// depth = 1000 + (max over the footprint cells of gx + gy) * 10 + layer.
export const LAYER = { plot: 1, podium: 2, plaza: 4, room: 5, beacon: 6, lift: 3 } as const;

export const depthKey = (maxSum: number, layer: number) => 1000 + maxSum * 10 + layer;
