import type { NextConfig } from "next";

// Static art is versioned with ?v=N, so browsers can cache it for a year.
const longCache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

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
    ];
  },
};

export default nextConfig;
