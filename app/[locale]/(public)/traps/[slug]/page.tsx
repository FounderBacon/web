import { TrapPageClient } from "@/components/traps/TrapPageClient"
import { TrapSeoContent } from "@/components/traps/TrapSeoContent"
import { getTrap } from "@/lib/trap-data"

interface Props {
  params: Promise<{ locale: string; slug: string }>
}

// Composant serveur : il lit le piege et rend son contenu en HTML (titre, stats,
// perks), que Google lit sans executer de JavaScript. La fiche interactive reste
// un composant client qui reprend la main apres le chargement.
export default async function TrapPage({ params }: Props) {
  const { locale, slug } = await params
  const trap = await getTrap(slug)

  return <TrapPageClient fallback={trap ? <TrapSeoContent trap={trap} locale={locale} /> : undefined} />
}
