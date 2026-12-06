import type { Metadata, Viewport } from "next";
import { Fredoka } from "next/font/google";
import RotateGate from "@/components/RotateGate";
import "./globals.css";

// v15: one rounded, chunky game-style font for everything (variable weight 300-700)
const fredoka = Fredoka({ variable: "--font-game", subsets: ["latin"], display: "swap" });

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
  // landscape phones: draw under the notch; the panels pad themselves with the safe-area insets
  viewportFit: "cover",
  themeColor: "#e9eeef",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fredoka.variable}>
      <body>
        {children}
        <RotateGate />
      </body>
    </html>
  );
}
