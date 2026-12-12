import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FounderBacon",
    short_name: "FounderBacon",
    description:
      "The first free, open REST API for Fortnite: Save the World.",
    start_url: "/",
    display: "standalone",
    background_color: "#190C27",
    theme_color: "#861AA0",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      // PNG opaques : l'ancien favicon etait un ecusson blanc sur fond
      // transparent, invisible sur le rond blanc des resultats Google.
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  }
}
