import type { MetadataRoute } from "next";

/** Gives Android phones the app's name and icon when it is added to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Job Assistant",
    start_url: "/",
    display: "browser",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
