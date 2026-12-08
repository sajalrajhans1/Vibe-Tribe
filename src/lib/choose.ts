// v18.4: applies preset picks (building, logo, banner) to the member's active project, from the wizard or an agent.
import type { User } from "./auth";
import { draftView, touchDraft } from "./drafts";
import { BANNER_PRESETS, buildingArt, logoUrl } from "./presets";
import { projectMeta, saveProjectMeta } from "./social";
import type { DraftSource } from "./types";

export type Picks = { building?: string; logo?: string; banner?: string };

export async function choosePresets(u: User, source: DraftSource | "web", picks: Picks) {
  const art = picks.building ? buildingArt(picks.building) : undefined;
  if (picks.building && !art) return { error: `Unknown building "${picks.building}". Use an id from get_presets.` };
  const logo = picks.logo ? logoUrl(picks.logo) : undefined;
  if (picks.logo && !logo) return { error: `Unknown logo "${picks.logo}". Use an id from get_presets.` };
  if (picks.banner && !BANNER_PRESETS.some((b) => b.id === picks.banner)) return { error: `Unknown banner "${picks.banner}". Use an id from get_presets.` };
  const r = await touchDraft(u, source, { ...(art ? { art } : {}), ...(logo ? { profile: { logo } } : {}) });
  if (picks.banner) await saveProjectMeta({ ...(await projectMeta(r)), banner: picks.banner });
  return { room: r, view: { chosen: picks, ...draftView(r) } };
}
