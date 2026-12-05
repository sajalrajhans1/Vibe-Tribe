import type { CSSProperties } from "react";
import type { RoomArt } from "@/lib/types";

/** The art file for a sprite drawn `px` screen pixels wide: the smallest width that is sharp enough. */
export function srcFor(art: RoomArt, px: number) {
  if (art.base && art.widths?.length) {
    const w = art.widths.find((x) => x >= px) ?? art.widths[art.widths.length - 1];
    const q = art.v ? `?v=${art.v}` : "";
    return { avif: `${art.base}-${w}.avif${q}`, webp: `${art.base}-${w}.webp${q}` };
  }
  return { avif: null, webp: art.url };
}

/** Smallest file of a sprite, used for its hit-test alpha mask (also the mask's cache key). */
export function maskUrl(art: RoomArt) {
  return art.base && art.widths?.length ? `${art.base}-${art.widths[0]}.webp${art.v ? `?v=${art.v}` : ""}` : art.url;
}

/** Files to build the mask from, best first: the small AVIF (often already cached from drawing), then WebP. */
export function maskSources(art: RoomArt) {
  const webp = maskUrl(art);
  return art.base && art.widths?.length ? [webp.replace(/\.webp(\?|$)/, ".avif$1"), webp] : [webp];
}

/** A sprite image: AVIF where the browser supports it, WebP otherwise, chosen by the browser itself. */
export function Pic({ art, px, className, style, alt = "", priority, onLoad }: {
  art: RoomArt; px: number; className?: string; style?: CSSProperties; alt?: string; priority?: boolean; onLoad?: () => void;
}) {
  const s = srcFor(art, px);
  const img = (
    <img className={className} src={s.webp} alt={alt} style={style} draggable={false} decoding="async"
      fetchPriority={priority ? "high" : undefined} loading={priority ? "eager" : undefined} onLoad={onLoad}
      // the server-rendered image may finish before React hydrates and attaches onLoad
      ref={onLoad ? (el) => { if (el?.complete && el.naturalWidth) onLoad(); } : undefined} />
  );
  return s.avif ? (
    <picture>
      <source type="image/avif" srcSet={s.avif} />
      {img}
    </picture>
  ) : (
    img
  );
}
