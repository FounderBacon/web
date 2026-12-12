import type { MetadataRoute } from "next"
import { isProduction } from "@/lib/env"

const DOMAIN = "https://founderbacon.com"

export default function robots(): MetadataRoute.Robots {
  // Hors production : bloquer tout crawling pour ne pas indexer
  // staging.founderbacon.com ni les previews.
  if (!isProduction()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    }
  }

  // Les robots IA (ChatGPT, Perplexity, Claude, Gemini...) ne sont volontairement
  // pas bloques : ils citent le site quand quelqu'un cherche une arme STW.
  // Une seule regle "*" s'applique donc a tous les robots.
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // Routes authentifiees (compte utilisateur)
          "/*/dashboard",
          "/*/settings",
          "/*/profile",
          "/*/login",
          "/*/auth/",
          // API Next.js internes (proxy-image, etc.)
          "/api/",
        ],
      },
    ],
    sitemap: `${DOMAIN}/sitemap.xml`,
  }
}
