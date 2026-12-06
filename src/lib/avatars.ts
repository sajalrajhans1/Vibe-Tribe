// v16: profile pictures and banners. A person picks one of 16 preset avatars (v16.9: DVC mascot characters,
// public/ui/av-*.webp) or uploads their own (/api/img/...); banners work the same way (public/ui/banner-*.webp).
export const PRESET_AVATARS = Array.from({ length: 16 }, (_, i) => `av-${i + 1}`);
export const PRESET_BANNERS = Array.from({ length: 6 }, (_, i) => `banner-${i + 1}`);
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;
// v16.9: the founding builders' own photos (set by the seed only; nobody can pick these)
const BUILDER_PHOTO = /^b-[a-z]+$/;
const UPLOAD = /^\/api\/img\/[a-f0-9-]{36}-(480|960)$/;

/** An avatar URL: an uploaded picture, a preset, or a preset picked from the id. */
export function avatarUrl(u: { id: string; avatar?: string }) {
  const a = u.avatar ?? "";
  if (UPLOAD.test(a)) return a;
  if (PRESET_AVATARS.includes(a) || BUILDER_PHOTO.test(a)) return `/ui/${a}.webp`;
  return `/ui/${PRESET_AVATARS[hash(u.id) % PRESET_AVATARS.length]}.webp`;
}
export function bannerUrl(seed: string, banner?: string) {
  if (banner && UPLOAD.test(banner)) return banner;
  if (banner && PRESET_BANNERS.includes(banner)) return `/ui/${banner}.webp`;
  return `/ui/${PRESET_BANNERS[hash(seed) % PRESET_BANNERS.length]}.webp`;
}
export const isPictureRef = (v: string, kind: "avatar" | "banner") => UPLOAD.test(v) || (kind === "avatar" ? PRESET_AVATARS : PRESET_BANNERS).includes(v);
