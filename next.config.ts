import type { NextConfig } from "next";

// Static art is versioned with ?v=N, so browsers can cache it for a year.
const longCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
const dayCache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // lets a phone on the same Wi-Fi load the dev server (http://192.168.29.62:3000)
  allowedDevOrigins: ["192.168.29.62"],
  compress: true,
  async headers() {
    return [
      { source: "/brands/:path*", headers: longCache },
      { source: "/world/:path*", headers: longCache },
      { source: "/sprites/:path*", headers: longCache },
      // v18.5: the app's own art (mascots, logos, banners, icons) and the landing pictures aren't versioned, so a day
      // fresh, then served from cache while it quietly checks for a newer copy (no wait on repeat visits)
      { source: "/ui/:path*", headers: dayCache },
      { source: "/landing/:path*", headers: dayCache },
    ];
  },
};

export default nextConfig;
