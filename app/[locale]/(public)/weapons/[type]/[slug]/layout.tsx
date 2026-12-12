import type { Metadata } from "next"
import { JsonLd } from "@/components/common/JsonLd"
import { weaponIconLarge } from "@/lib/cdn"
import { isValidLocale, type Locale } from "@/lib/i18n"
import { breadcrumbSchema, thingPageSchema } from "@/lib/jsonld"
import { itemDescription, itemTitle, nameFromSlug, pageAlternates, socialMetadata } from "@/lib/seo"
import { getWeapon } from "@/lib/weapon-data"

interface Props {
  params: Promise<{ locale: string; type: string; slug: string }>
  children: React.ReactNode
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, type, slug } = await params
  const locale: Locale = isValidLocale(raw) ? raw : "en"
  const weapon = await getWeapon(type, slug)

  const name = weapon?.name ?? nameFromSlug(slug, { stripRarity: true })
  const description = itemDescription({
    name,
    description: weapon?.description,
    qualifiers: [weapon?.rarity, weapon?.category],
    kind: "weapon",
  })

  return {
    title: itemTitle(name),
    description,
    ...socialMetadata({ locale, path: `/weapons/${type}/${slug}`, title: `${name} | FounderBacon`, description }),
    alternates: pageAlternates(locale, `/weapons/${type}/${slug}`),
  }
}

export default async function WeaponLayout({ children, params }: Props) {
  const { locale: raw, type, slug } = await params
  const locale: Locale = isValidLocale(raw) ? raw : "en"
  const weapon = await getWeapon(type, slug)

  const name = weapon?.name ?? nameFromSlug(slug, { stripRarity: true })
  const url = `/${locale}/weapons/${type}/${slug}`
  const description = itemDescription({
    name,
    description: weapon?.description,
    qualifiers: [weapon?.rarity, weapon?.category],
    kind: "weapon",
  })

  return (
    <>
      <JsonLd
        data={[
          thingPageSchema({
            name,
            description,
            url,
            category: weapon?.category ?? type,
            ...(weapon?.icon && {
              image: weaponIconLarge(
                weapon.icon,
                type === "melee" ? "weapons-melee" : "weapons-ranged",
              ),
            }),
          }),
          breadcrumbSchema([
            { name: "Home", url: `/${locale}` },
            { name: "Weapons", url: `/${locale}/search/weapons` },
            { name, url },
          ]),
        ]}
      />
      {children}
    </>
  )
}
