import { cache } from "react"
import { notFound } from "next/navigation"
import { ApiError } from "@/lib/api/client"
import { fetchTrap } from "@/lib/api/traps"
import type { TrapDetail } from "@/lib/types/trap"

// Lecture d'un piege cote serveur, partagee par le layout (metadonnees, JSON-LD)
// et la page (contenu HTML) : `cache` ne declenche qu'un appel API par requete.
export const getTrap = cache(async (slug: string): Promise<TrapDetail | null> => {
  try {
    return await fetchTrap(slug)
  } catch (error) {
    // Slug inconnu : vraie page 404 (noindex) ; API down : metadonnees derivees du slug.
    if (error instanceof ApiError && error.status === 404) notFound()
    return null
  }
})
