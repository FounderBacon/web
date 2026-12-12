import type { MetadataRoute } from "next"
import { locales } from "@/lib/i18n"
import routes from "@/lib/sitemap-routes.generated.json"

const DOMAIN = "https://founderbacon.com"
const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "")

// Les pages viennent de lib/sitemap-routes.generated.json, genere avant `dev`
// et `build` par scripts/generate-sitemap-routes.mjs : une nouvelle page est
// reprise sans toucher a ce fichier. Le contenu (armes, heros...) vient de l'API.

// L'API plafonne `limit` a 100 : au-dela elle repond 400. L'ancienne version
// demandait 200 a 500 elements et avalait l'erreur, ce qui vidait le sitemap
// de toutes les armes, pieges, heros et survivants sans aucun message.
// On pagine donc par 100, et une erreur API fait echouer la generation (la
// derniere version valide reste servie) au lieu de publier un sitemap vide.
const PAGE_SIZE = 100

// Le sitemap est mis en cache : on le regenere toutes les heures pour suivre
// les nouvelles armes sans redeploiement.
const REVALIDATE_SECONDS = 3600

interface Item {
  slug: string
  updatedAt?: string
}

interface ListPage {
  data?: Item[]
  pagination?: { totalPages?: number }
}

// D'ou viennent les elements d'une route dynamique.
interface Source {
  urlPrefix: string
  endpoint: string
  // `fields=slug,updatedAt` reduit la charge utile ; le changelog ne l'accepte pas.
  fields?: boolean
  // Source devinee par convention : un 404 veut dire "pas de liste", pas une panne.
  optional?: boolean
}

// Convention : "/<section>/[slug]" se liste via "/v1/<section>". Seules les
// routes qui y derogent sont declarees ici.
const SOURCE_OVERRIDES: Record<string, Source[]> = {
  "/changelog/[version]": [{ urlPrefix: "/changelog", endpoint: "/v1/bacon/changelog", fields: false }],
  "/weapons/[type]/[slug]": [
    { urlPrefix: "/weapons/ranged", endpoint: "/v1/weapons/ranged" },
    { urlPrefix: "/weapons/melee", endpoint: "/v1/weapons/melee" },
  ],
}

function sourcesFor(pattern: string): Source[] {
  const override = SOURCE_OVERRIDES[pattern]
  if (override) return override
  const match = pattern.match(/^\/([^/[]+)\/\[[^/]+\]$/)
  if (!match) {
    throw new Error(
      `sitemap: la route dynamique "${pattern}" n'a pas de source. Ajoute-la dans SOURCE_OVERRIDES (app/sitemap.ts).`,
    )
  }
  return [{ urlPrefix: `/${match[1]}`, endpoint: `/v1/${match[1]}`, optional: true }]
}

async function fetchPage(source: Source, page: number): Promise<ListPage> {
  const fields = source.fields === false ? "" : "&fields=slug,updatedAt"
  const res = await fetch(`${API_URL}${source.endpoint}?limit=${PAGE_SIZE}&page=${page}${fields}`, {
    next: { revalidate: REVALIDATE_SECONDS },
  })
  if (res.status === 404 && source.optional) {
    console.warn(`sitemap: ${source.endpoint} introuvable (404), route ignoree`)
    return {}
  }
  if (!res.ok) throw new Error(`sitemap: ${source.endpoint} page ${page} a repondu HTTP ${res.status}`)
  return (await res.json()) as ListPage
}

// Recupere toutes les pages d'une liste paginee, dedoublonnees par slug : deux
// heros reviennent deux fois dans l'API (double-agent-evelynn-legendary,
// shockgunner-grizzly-legendary), ce qui produirait des <loc> en double.
async function fetchAll(source: Source): Promise<Item[]> {
  if (!API_URL) return []
  const first = await fetchPage(source, 1)
  const totalPages = first.pagination?.totalPages ?? 1
  const rest = await Promise.all(
    Array.from({ length: Math.max(totalPages - 1, 0) }, (_, i) => fetchPage(source, i + 2)),
  )
  const bySlug = new Map<string, Item>()
  for (const item of [first, ...rest].flatMap((p) => p.data ?? [])) {
    if (item.slug && !bySlug.has(item.slug)) bySlug.set(item.slug, item)
  }
  return [...bySlug.values()]
}

type Frequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>

// Une entree par locale, chacune declarant toutes les variantes (hreflang),
// comme le font deja les balises <link rel="alternate"> des pages.
function entries(path: string, changeFrequency: Frequency, priority: number, lastModified?: string): MetadataRoute.Sitemap {
  const languages = {
    ...Object.fromEntries(locales.map((l) => [l, `${DOMAIN}/${l}${path}`])),
    "x-default": `${DOMAIN}/en${path}`,
  }
  return locales.map((locale) => ({
    url: `${DOMAIN}/${locale}${path}`,
    ...(lastModified && { lastModified }),
    changeFrequency,
    priority,
    alternates: { languages },
  }))
}

// Priorites par defaut ; seules les exceptions sont listees.
function staticPriority(path: string): number {
  if (path === "") return 1
  if (path.startsWith("/search")) return 0.8
  if (path === "/hero-loadout") return 0.7
  if (path === "/privacy") return 0.3
  return 0.6
}

function contentPriority(urlPrefix: string): number {
  if (urlPrefix.startsWith("/weapons")) return 0.7
  if (["/changelog", "/survivors", "/survivor-leads"].includes(urlPrefix)) return 0.4
  return 0.6
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sources = routes.dynamic.flatMap(sourcesFor)
  const lists = await Promise.all(sources.map(async (source) => ({ source, items: await fetchAll(source) })))

  // Pas de lastModified sur les pages statiques : une date "maintenant" a
  // chaque build ne dit rien aux moteurs. Les pages de contenu portent la
  // vraie date de mise a jour issue de l'API.
  const staticPages = routes.static.flatMap((path) =>
    entries(path, path === "/privacy" ? "yearly" : "weekly", staticPriority(path)),
  )

  const contentPages = lists.flatMap(({ source, items }) =>
    items.flatMap((item) => entries(`${source.urlPrefix}/${item.slug}`, "monthly", contentPriority(source.urlPrefix), item.updatedAt)),
  )

  return [...staticPages, ...contentPages]
}
