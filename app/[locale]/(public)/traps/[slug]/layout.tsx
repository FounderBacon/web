import type { Metadata } from "next"
import { JsonLd } from "@/components/common/JsonLd"
import { isValidLocale, type Locale } from "@/lib/i18n"
import { breadcrumbSchema, thingPageSchema } from "@/lib/jsonld"
import { itemDescription, itemTitle, nameFromSlug, pageAlternates, socialMetadata } from "@/lib/seo"
import { getTrap } from "@/lib/trap-data"

interface Props {
  params: Promise<{ locale: string; slug: string }>
  children: React.ReactNode
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, slug } = await params
  const locale: Locale = isValidLocale(raw) ? raw : "en"
  const trap = await getTrap(slug)

  const name = trap?.name ?? nameFromSlug(slug, { stripRarity: true })
  const description = itemDescription({
    name,
    description: trap?.description,
    qualifiers: [trap?.rarity, trap?.placement],
    kind: "trap",
  })

  return {
    title: itemTitle(name),
    description,
    ...socialMetadata({ locale, path: `/traps/${slug}`, title: `${name} | FounderBacon`, description }),
    alternates: pageAlternates(locale, `/traps/${slug}`),
  }
}

export default async function TrapLayout({ children, params }: Props) {
  const { locale: raw, slug } = await params
  const locale: Locale = isValidLocale(raw) ? raw : "en"
  const trap = await getTrap(slug)

  const name = trap?.name ?? nameFromSlug(slug, { stripRarity: true })
  const url = `/${locale}/traps/${slug}`
  const description = itemDescription({
    name,
    description: trap?.description,
    qualifiers: [trap?.rarity, trap?.placement],
    kind: "trap",
  })

  return (
    <>
      <JsonLd
        data={[
          thingPageSchema({
            name,
            description,
            url,
            category: "Trap",
          }),
          breadcrumbSchema([
            { name: "Home", url: `/${locale}` },
            { name: "Traps", url: `/${locale}/search/traps` },
            { name, url },
          ]),
        ]}
      />
      {children}
    </>
  )
}
