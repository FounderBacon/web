import { cache } from "react"
import { notFound } from "next/navigation"
import { ApiError } from "@/lib/api/client"
import { fetchMeleeWeapon, fetchRangedWeapon } from "@/lib/api/weapons"
import type { WeaponDetail } from "@/lib/types/weapon"

// Lecture d'une arme cote serveur, partagee par le layout (metadonnees, JSON-LD)
// et la page (contenu HTML). `cache` fait que les deux ne declenchent qu'un seul
// appel API par requete.
export const getWeapon = cache(async (type: string, slug: string): Promise<WeaponDetail | null> => {
  try {
    return type === "melee" ? await fetchMeleeWeapon(slug) : await fetchRangedWeapon(slug)
  } catch (error) {
    // Slug inconnu : vraie page 404 (noindex), sinon Google pourrait indexer
    // n'importe quelle URL /weapons/<type>/<texte> comme une page d'arme.
    if (error instanceof ApiError && error.status === 404) notFound()
    // API down : on retombe sur les metadonnees derivees du slug plutot que
    // de casser le rendu de la page.
    return null
  }
})
