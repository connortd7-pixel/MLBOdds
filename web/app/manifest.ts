import type { MetadataRoute } from "next";

// Web app manifest: lets browsers install Linewatch as an app (home screen icon, own window)
// and is what packaging tools (e.g. PWABuilder for Google Play / Microsoft Store) read.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Linewatch: MLB odds tracker",
    short_name: "Linewatch",
    description: "MLB odds across sportsbooks, results, and season-long bet performance.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f9f9f7",
    theme_color: "#f9f9f7", // matches the light page; the per-scheme <meta name="theme-color"> wins in browsers
    categories: ["sports"],
    lang: "en-US",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today's odds", short_name: "Today", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Dashboard", url: "/dashboard", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Teams", url: "/teams", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
