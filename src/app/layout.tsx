import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  // absolute links for share previews (og:image); SITE_URL overrides the live deploy
  metadataBase: new URL(process.env.SITE_URL || (process.env.NODE_ENV === "production" ? "https://dvc-build.apps.breezedeploy.dev" : "http://localhost:3000")),
  title: "Vibe Tribe — a living city of builders",
  description: "Explore a growing isometric city where every room is a real business. Hover, fly in, meet the people behind it, and vote their tower higher.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#e9eeef",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
