import Link from "next/link"
import { SectionContainer } from "@/components/public/SectionContainer"
import { RARITY_TEXT, formatStatName } from "@/lib/constants"
import { formatStat } from "@/lib/format"
import { splitPerkSlots } from "@/lib/perks"
import type { TierData } from "@/lib/types/shared"
import type { TrapDetail } from "@/lib/types/trap"

// Contenu HTML de la fiche de piege, rendu cote serveur (voir WeaponSeoContent) :
// titre, stats et perks lisibles par les robots, et affichage de depart avant
// que la fiche interactive (TrapPageClient) prenne le relais.
const TRAP_STATS = ["damage", "dps", "impactDamage", "critChance", "critMultiplier", "armTime", "fireDelay", "reloadTime", "durability"]

// Stats du plus haut tier, celles que les joueurs recherchent.
function topTier(trap: TrapDetail): { tier: string; data: TierData } | null {
  const keys = Object.keys(trap.tiers)
  const tier = trap.tiers[String(trap.maxTier)] ? String(trap.maxTier) : keys[keys.length - 1]
  const data = tier ? trap.tiers[tier] : undefined
  return data?.stats ? { tier, data } : null
}

export function TrapSeoContent({ trap, locale }: { trap: TrapDetail; locale: string }) {
  const top = topTier(trap)
  const stats = top
    ? TRAP_STATS.filter((k) => typeof top.data.stats[k] === "number").map((k) => [k, top.data.stats[k] as number] as const)
    : []
  const { buildSlots, weaponSlot } = splitPerkSlots(trap.perkSlots)
  const rarityClass = RARITY_TEXT[trap.rarity] ?? "text-muted-foreground"
  // 23 perks ont un nom vide en base : on ne les liste pas. Un perk existe en
  // plusieurs raretes : on ne liste chaque nom qu'une fois.
  const names = (perks: { name: string }[]) => [...new Set(perks.map((p) => p.name).filter((n) => n.trim() !== ""))]
  const trapPerk = weaponSlot ? names(weaponSlot.availablePerks) : []

  return (
    <SectionContainer className="min-h-screen">
      <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 lg:px-6">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <Link href={`/${locale}/search/traps`} className="hover:text-foreground">Traps</Link>
          {" / "}
          <span className="capitalize">{trap.placement}</span>
        </nav>

        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold uppercase leading-tight text-foreground">{trap.name}</h1>
          <p className={`text-sm font-semibold capitalize ${rarityClass}`}>
            {trap.rarity} {trap.placement} trap, Fortnite Save the World
          </p>
          {trap.description && <p className="text-sm leading-relaxed text-muted-foreground">{trap.description}</p>}
        </header>

        {top && stats.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{trap.name} stats (tier {top.tier})</h2>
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

        {trapPerk.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{trap.name} trap perk</h2>
            <p className="text-sm text-muted-foreground">{trapPerk.join(", ")}</p>
          </section>
        )}

        {buildSlots.some((s) => names(s.availablePerks).length > 0) && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{trap.name} perk rolls</h2>
            {buildSlots.map((slot, index) => {
              const list = names(slot.availablePerks)
              if (list.length === 0) return null
              return (
                <div key={slot.slot} className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    Slot {index + 1}, unlocks at level {slot.unlockLevel}
                  </h3>
                  <p className="text-sm text-muted-foreground">{list.join(", ")}</p>
                </div>
              )
            })}
          </section>
        )}

        {top && top.data.crafting.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold uppercase text-foreground">{trap.name} crafting cost</h2>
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
