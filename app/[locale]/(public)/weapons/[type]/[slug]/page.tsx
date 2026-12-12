import { WeaponPageClient } from "@/components/weapons/WeaponPageClient"
import { WeaponSeoContent } from "@/components/weapons/WeaponSeoContent"
import { getWeapon } from "@/lib/weapon-data"

interface Props {
  params: Promise<{ locale: string; type: string; slug: string }>
}

// Composant serveur : il lit l'arme et rend son contenu en HTML (titre, stats,
// perks), que Google lit sans executer de JavaScript. La fiche interactive
// (calculateur, perks, comparateur) reste un composant client qui reprend la
// main apres le chargement.
export default async function WeaponPage({ params }: Props) {
  const { locale, type, slug } = await params
  const weapon = await getWeapon(type, slug)

  return <WeaponPageClient fallback={weapon ? <WeaponSeoContent weapon={weapon} locale={locale} /> : undefined} />
}
