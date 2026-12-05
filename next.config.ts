import type { NextConfig } from "next";

// Static art is versioned with ?v=N, so browsers can cache it for a year.
const longCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  async headers() {
    return [
      { source: "/rooms/:path*", headers: longCache },
      { source: "/brands/:path*", headers: longCache },
      { source: "/scenery/:path*", headers: longCache },
    ];
  },
};

export default nextConfig;
