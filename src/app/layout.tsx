import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import RotateGate from "@/components/RotateGate";
import ReplayEntrances from "@/components/ReplayEntrances";
import "./globals.css";

// v16: one soft, rounded, mac-like font for everything (variable weight 300-800)
const nunito = Nunito({ variable: "--font-ui", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  // absolute links for share previews (og:image); SITE_URL overrides the live deploy
  metadataBase: new URL(process.env.SITE_URL || (process.env.NODE_ENV === "production" ? "https://dvc-build.apps.breezedeploy.dev" : "http://localhost:3000")),
  title: "Vibe Tribe — a living city of builders",
  description: "A living city of real companies. Put your company's building on the map, meet the teams behind the others, and grow a community around your project.",
  applicationName: "Vibe Tribe",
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
    <html lang="en" className={nunito.variable}>
      <body>
        {children}
        <RotateGate />
        <ReplayEntrances />
      </body>
    </html>
  );
}
