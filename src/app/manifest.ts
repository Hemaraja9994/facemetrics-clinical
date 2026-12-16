import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FaceMetrics Clinical",
    short_name: "FaceMetrics",
    description: "Standardized facial photodocumentation and anthropometric analysis for clinicians.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // On Windows/macOS installed apps, let our own title bar sit in the window frame
    display_override: ["window-controls-overlay", "standalone"],
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#5b30d9",
    categories: ["medical", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
