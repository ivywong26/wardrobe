import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ivy's wardrobe",
    short_name: "Wardrobe",
    description: "My wardrobe, tagged",
    start_url: "/",
    display: "standalone",
    background_color: "#f4ede0",
    theme_color: "#f4ede0",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
