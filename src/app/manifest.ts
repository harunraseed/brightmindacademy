import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BrightMind Academy",
    short_name: "BrightMind",
    description: "Classes, homework, worksheets, results and reports for BrightMind Academy.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f8fb",
    theme_color: "#0b2e6f",
    icons: [
      { src: "/brand/logo-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/logo-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
