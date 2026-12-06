import type { MetadataRoute } from "next";

// v14: added to a phone's home screen, Vibe Tribe opens full screen and sideways, like a game
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Vibe Tribe",
    short_name: "Vibe Tribe",
    description: "A living city of builders: explore it, meet the people behind each building, and vote it taller.",
    start_url: "/city",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#0b151b",
    theme_color: "#e9eeef",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
