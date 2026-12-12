import Link from "next/link"
import { SectionContainer } from "@/components/public/SectionContainer"
import { RARITY_TEXT, formatStatName } from "@/lib/constants"
import { formatStat } from "@/lib/format"
import { splitPerkSlots } from "@/lib/perks"
import type { TierData, TierEntry, WeaponDetail } from "@/lib/types/weapon"

// Contenu HTML de la fiche d'arme, rendu cote serveur.
//
// La fiche interactive (WeaponPageClient) charge l'arme apres le montage : sans
// ce bloc, le HTML servi aux robots ne contenait ni titre ni stats. Il sert
// aussi d'affichage de depart pour les visiteurs, jusqu'a ce que la fiche
// interactive prenne le relais.
const RANGED_STATS = ["damage", "dps", "firingRate", "clipSize", "reloadTime", "critChance", "critMultiplier", "headshotMultiplier", "rangeMax", "durability"]
const MELEE_STATS = ["damage", "dps", "attackSpeed", "range", "critChance", "durability"]

// Un palier porte soit les donnees directement, soit un bloc `ore` et/ou
// `crystal` : au plus haut palier, certaines armes n'ont que `ore`, donc
// isTierSplit (qui exige les deux) ne suffit pas.
function resolveTierData(entry: TierEntry): TierData | null {
  if ("ore" in entry || "crystal" in entry) {
    const split = entry as Partial<{ ore: TierData; crystal: TierData }>
    return split.ore ?? split.crystal ?? null
  }
  return entry as TierData
}

// Stats du plus haut tier (celles que les joueurs recherchent) ; minerai par defaut.
function topTierData(weapon: WeaponDetail): { tier: string; data: TierData } | null {
  const keys = Object.keys(weapon.tiers)
  const tier = weapon.tiers[String(weapon.maxTier)] ? String(weapon.maxTier) : keys[keys.length - 1]
  const entry: TierEntry | undefined = tier ? weapon.tiers[tier] : undefined
  const data = entry ? resolveTierData(entry) : null
  return data?.stats ? { tier, data } : null
}

export function WeaponSeoContent({ weapon, locale }: { weapon: WeaponDetail; locale: string }) {
  const top = topTierData(weapon)
  const statKeys = weapon.type === "melee" ? MELEE_STATS : RANGED_STATS
  const stats = top
    ? statKeys.filter((k) => typeof top.data.stats[k] === "number").map((k) => [k, top.data.stats[k] as number] as const)
    : []
  const { buildSlots, weaponSlot } = splitPerkSlots(weapon.perkSlots)
  const rarityClass = RARITY_TEXT[weapon.rarity] ?? "text-muted-foreground"
  const uniqueByName = <T extends { name: string }>(items: T[]): T[] =>
    items.filter((p, i) => items.findIndex((q) => q.name === p.name) === i)
  // 23 perks ont un nom vide en base : on ne les liste pas.
  const named = <T extends { name: string }>(items: T[]): T[] => items.filter((p) => p.name.trim() !== "")

  return (
    <SectionContainer className="min-h-screen">
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 lg:px-6">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <Link href={`/${locale}/search/weapons`} className="hover:text-foreground">Weapons</Link>
          {" / "}
          <span className="capitalize">{weapon.type}</span>
          {" / "}
          <span className="capitalize">{weapon.category}</span>
        </nav>

        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold uppercase leading-tight text-foreground">{weapon.name}</h1>
          <p className={`text-sm font-semibold capitalize ${rarityClass}`}>
            {weapon.rarity} {weapon.category} {weapon.type} weapon, Fortnite Save the World
          </p>
          {weapon.description && <p className="text-sm leading-relaxed text-muted-foreground">{weapon.description}</p>}
        </header>

        {top && stats.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">
              {weapon.name} stats (tier {top.tier})
            </h2>
            <dl className="grid grid-cols-2 gap-px border border-border/50 bg-border/50 sm:grid-cols-3">
              {stats.map(([key, value]) => (
                <div key={key} className="bg-background px-3 py-2">
                  <dt className="text-xs text-muted-foreground">{formatStatName(key)}</dt>
                  <dd className="text-base font-semibold text-foreground">{formatStat(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {weaponSlot && named(weaponSlot.availablePerks).length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{weapon.name} weapon perk</h2>
            <ul className="flex flex-col gap-2">
              {uniqueByName(named(weaponSlot.availablePerks)).map((perk) => (
                <li key={perk.perkId} className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{perk.name}</span>
                  {perk.description ? `: ${perk.description}` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}

        {buildSlots.some((s) => named(s.availablePerks).length > 0) && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{weapon.name} perk rolls</h2>
            {buildSlots.map((slot, index) => {
              // Un perk existe en plusieurs raretes : on ne liste chaque nom qu'une fois.
              const names = [...new Set(named(slot.availablePerks).map((p) => p.name))]
              if (names.length === 0) return null
              return (
                <div key={slot.slot} className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    Slot {index + 1}, unlocks at level {slot.unlockLevel}
                  </h3>
                  <p className="text-sm text-muted-foreground">{names.join(", ")}</p>
                </div>
              )
            })}
          </section>
        )}

        {top && top.data.crafting.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{weapon.name} crafting cost</h2>
            <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
              {top.data.crafting.map((c) => (
                <li key={c.name}>
                  {c.quantity} x {c.name}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </SectionContainer>
  )
}
